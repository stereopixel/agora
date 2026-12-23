//! The real protocol (keys, proven mental-poker shuffles, public shares, beacon, signed log)
//! between independent peers, with honest and hostile hosts and seats.

mod common;

use agora_core::{CardRef, Game, Seat, SeatSet};
use agora_crypto::proofs::prove_key;
use agora_crypto::sign::Keypair;
use agora_crypto::{Entropy, PointBytes, SeededEntropy, hex};
use agora_protocol::wire::{Body, Envelope, Signed};
use agora_protocol::{Received, Secrets, Stage, Table, TableConfig, Verdict};
use agora_sim::{Bot, Host, NetSim, RandomBot, SplitMix64};
use common::{Action, Config, HighCard, Zone};
use curve25519_dalek::RistrettoPoint;

fn cfg(seats: u8) -> TableConfig<HighCard> {
    TableConfig { room: [7; 16], seats, game: Config::default() }
}

fn bots(n: u8) -> Vec<Box<dyn Bot<HighCard>>> {
    (0..n).map(|s| Box::new(RandomBot::new(s as u64)) as Box<dyn Bot<HighCard>>).collect()
}

fn hand(sim: &NetSim<HighCard>, seat: Seat) -> CardRef {
    sim.table(0).game().expect("game").zones.cards(Zone::Hand(seat))[0]
}

#[test]
fn honest_tables_play_to_a_clean_end() {
    for seed in 0..20 {
        let mut sim = NetSim::new(cfg(4), seed);
        let verdict = sim.run(&mut bots(4), 50).unwrap_or_else(|e| panic!("seed {seed}: {e}"));
        assert_eq!(verdict, Verdict::Clean);
        assert!(sim.incidents.is_empty(), "seed {seed}: {:?}", sim.incidents);
        let game = sim.table(0).game().expect("game");
        let winner = *game.outcome().expect("winner");
        let best = game.shown.iter().flatten().max().copied();
        assert_eq!(game.shown[winner as usize], best, "the highest card wins");
    }
}

#[test]
fn a_dealt_card_is_readable_only_by_its_owner() {
    let mut sim = NetSim::new(cfg(4), 1);
    sim.settle().expect("deal");
    for owner in 0..4u8 {
        let card = hand(&sim, owner);
        for viewer in 0..4u8 {
            let known = sim.table(viewer).private().get(card);
            assert_eq!(known.is_some(), viewer == owner, "seat {viewer} on seat {owner}'s card");
        }
        // The most a curious host (or anyone) can do: combine every public share.
        let t = sim.table(0);
        let ct = t.ciphertext(card).expect("slot");
        let shares: Vec<_> = t.shares(card).into_iter().map(|(_, d)| d).collect();
        assert_eq!(shares.len(), 3, "every other seat's share is public");
        assert_eq!(t.codec().id(&ct.combine(&shares)), None, "still unreadable");
    }
}

#[test]
fn forged_replayed_and_tampered_messages_are_dropped() {
    let mut sim = NetSim::new(cfg(3), 2);
    sim.settle().expect("deal");
    let genuine = sim
        .log
        .iter()
        .find(|m| m.open().is_some_and(|e| e.seat == 2 && matches!(e.body, Body::Shares { .. })))
        .cloned()
        .expect("seat 2 posted shares");

    // Replay.
    sim.send(genuine.clone());
    // Tampered body.
    let mut tampered = genuine.clone();
    let last = tampered.envelope.len() - 1;
    tampered.envelope[last] ^= 1;
    sim.send(tampered);
    // A new key claiming to be seat 2.
    let env = Envelope { seq: 99, ..genuine.open().expect("envelope") };
    let impostor = agora_crypto::sign::Keypair::from_seed([42; 32]);
    sim.send(Signed::seal(&env, &impostor));
    sim.settle().expect("still in sync");

    // The strongest forgery a host can make: correct sequence number, previous-message hash and
    // log view (all public), just not seat 2's key. Only the signature gives it away.
    let last = sim
        .log
        .iter()
        .rev()
        .find(|m| m.open().is_some_and(|e| e.seat == 2) && m.verify(&seat2_key(&sim)))
        .cloned()
        .expect("seat 2 has spoken");
    let last_env = last.open().expect("envelope");
    let forged = Envelope {
        seq: last_env.seq + 1,
        prev: last.hash(),
        seen: sim.log.len() as u64,
        view: sim.table(0).digest(),
        body: Body::Abort { reason: "forged".into() },
        ..last_env
    };
    sim.send(Signed::seal(&forged, &impostor));
    sim.settle().expect("still in sync");

    let dropped =
        sim.incidents.iter().filter(|(_, _, r)| matches!(r, Received::Dropped(_))).count();
    assert_eq!(dropped, 4 * 3, "every peer drops all four");
    let verdict = sim.run(&mut bots(3), 50).expect("game unaffected");
    assert_eq!(verdict, Verdict::Clean);
}

/// Seat 2's signing key, as announced in its Join.
fn seat2_key(sim: &NetSim<HighCard>) -> agora_crypto::sign::PublicKeyBytes {
    sim.log
        .iter()
        .find_map(|m| match m.open()?.body {
            Body::Join { signing, .. } if m.open()?.seat == 2 => Some(signing),
            _ => None,
        })
        .expect("seat 2 joined")
}

#[test]
fn bad_decryption_shares_are_refused_and_blamed() {
    let mut sim = NetSim::new(cfg(3), 3);
    sim.tables[1].cheats.corrupt_shares = true;
    sim.settle().expect("in sync");
    assert!(matches!(sim.stage(), Stage::Batch(_)), "the deal can't finish");
    assert_eq!(sim.table(0).waiting_on().iter().collect::<Vec<_>>(), vec![1], "seat 1 is blamed");
    assert!(
        sim.table(2).rejections().iter().any(|(s, r)| *s == 1 && r.contains("bad share proof"))
    );
}

/// Drops everything one seat sends after its first `allow` messages.
struct Censor {
    seat: Seat,
    allow: usize,
    seen: usize,
}

impl Host for Censor {
    fn sequence(&mut self, incoming: Vec<Signed>, _: &mut SplitMix64) -> Vec<Signed> {
        incoming
            .into_iter()
            .filter(|m| {
                if m.open().is_some_and(|e| e.seat == self.seat) {
                    self.seen += 1;
                    self.seen <= self.allow
                } else {
                    true
                }
            })
            .collect()
    }
}

#[test]
fn a_censoring_host_stalls_the_table_visibly() {
    let host = Box::new(Censor { seat: 2, allow: 1, seen: 0 }); // only seat 2's Join gets through
    let mut sim = NetSim::with_host(cfg(3), 4, host);
    sim.settle().expect("in sync");
    assert!(sim.table(0).waiting_on().contains(2), "everyone sees who the table waits for");
}

#[test]
fn an_equivocating_host_is_caught() {
    let mut sim = NetSim::new(cfg(3), 5);
    // Collect the three joins, then show seat 1 a different order than everyone else.
    let joins: Vec<Signed> = sim.tables.iter_mut().flat_map(|t| t.poll()).collect();
    for (seat, t) in sim.tables.iter_mut().enumerate() {
        let order: Vec<&Signed> =
            if seat == 1 { joins.iter().rev().collect() } else { joins.iter().collect() };
        for m in order {
            t.receive(m);
        }
    }
    // Seat 0 now shuffles, citing its view of the log; seat 1's view differs.
    let shuffle = sim.tables[0].poll();
    assert_eq!(shuffle.len(), 1);
    assert!(matches!(sim.tables[1].receive(&shuffle[0]), Received::Halted(_)));
    assert_eq!(sim.tables[2].receive(&shuffle[0]), Received::Accepted);
}

#[test]
fn a_shuffler_that_substitutes_a_card_is_caught_at_once() {
    let mut sim = NetSim::new(cfg(4), 6);
    sim.tables[2].cheats.shuffle = Some(Box::new(|deck, joint, codec| {
        let ace = codec.point(9).expect("card 9");
        deck[0] = agora_crypto::elgamal::Ciphertext::open(ace)
            .rerandomize(&curve25519_dalek::Scalar::from(5u64), joint);
    }));
    sim.settle().expect("in sync");
    for seat in 0..4 {
        match sim.table(seat).stage() {
            Stage::Done { verdict, reason } => {
                assert_eq!(verdict, &Verdict::Cheated(2), "seat {seat}");
                assert!(reason.as_deref().is_some_and(|r| r.contains("seat 2")));
            }
            other => panic!("seat {seat}: expected the table to stop, got {other:?}"),
        }
    }
    assert!(sim.table(3).game().expect("game").shown.iter().all(Option::is_none), "no play");
}

#[test]
fn a_shuffler_that_drops_a_card_is_caught() {
    let mut sim = NetSim::new(cfg(2), 16);
    sim.tables[0].cheats.shuffle = Some(Box::new(|deck, _, _| {
        deck.pop();
    }));
    sim.settle().expect("in sync");
    assert!(matches!(sim.stage(), Stage::Done { verdict: Verdict::Cheated(0), .. }));
}

#[test]
fn authentic_but_illegal_actions_are_rejected_by_every_peer() {
    let mut sim = NetSim::new(cfg(2), 7);
    sim.settle().expect("deal");
    let mine = hand(&sim, 0);
    // Seat 0 signs two shows before either is sequenced: the second is out of turn.
    let first = sim.tables[0].act(&Action::Show(mine)).expect("valid");
    let second = sim.tables[0].act(&Action::Show(mine)).expect("built before the first landed");
    sim.log.push(first);
    sim.log.push(second);
    let idx = sim.log.len() - 1;
    sim.settle().expect("in sync");
    let rejected: Vec<_> = sim
        .incidents
        .iter()
        .filter(|(i, _, r)| *i == idx && matches!(r, Received::Rejected(_)))
        .collect();
    assert_eq!(rejected.len(), 2, "both peers reject it: {:?}", sim.incidents);
    let verdict = sim.run(&mut bots(2), 50).expect("game continues");
    assert_eq!(verdict, Verdict::Clean);
}

#[test]
fn aborting_ends_the_table() {
    let mut sim = NetSim::new(cfg(3), 8);
    sim.settle().expect("deal");
    let msg = sim.tables[1].abort("had to go");
    sim.send(msg);
    sim.settle().expect("in sync");
    match sim.stage() {
        Stage::Done { reason, verdict } => {
            assert_eq!(verdict, &Verdict::Abandoned(SeatSet::one(1)), "quitting forfeits");
            assert!(reason.as_deref().is_some_and(|r| r.contains("had to go")));
        }
        other => panic!("expected done, got {other:?}"),
    }
}

#[test]
fn a_playing_card_needs_only_the_owners_message() {
    // After the deal, showing your card is a single message: the other shares are already public.
    let mut sim = NetSim::new(cfg(4), 9);
    sim.settle().expect("deal");
    let before = sim.log.len();
    let card = hand(&sim, 3);
    let msg = sim.tables[3].act(&Action::Show(card)).expect("valid");
    sim.send(msg);
    sim.settle().expect("in sync");
    assert_eq!(sim.log.len(), before + 1);
    assert!(sim.table(1).public().get(card).is_some(), "now face up for everyone");
}

/// A Join for `seat` signed by a stranger, as only the host could inject it.
fn impostor_join(sim: &NetSim<HighCard>, seat: Seat, valid_proof: bool) -> (Signed, Keypair) {
    forged_join(sim, seat, valid_proof, Vec::new())
}

fn forged_join(
    sim: &NetSim<HighCard>,
    seat: Seat,
    valid_proof: bool,
    look: Vec<String>,
) -> (Signed, Keypair) {
    let mut e = SeededEntropy::new(99);
    let key = Keypair::from_seed(e.bytes32());
    let x = e.scalar();
    let mut ctx = [7u8; 16].to_vec(); // the room
    ctx.extend_from_slice(b"/key/");
    ctx.push(if valid_proof { seat } else { seat + 1 });
    let body = Body::Join {
        signing: key.public(),
        elgamal: PointBytes::encode(&RistrettoPoint::mul_base(&x)),
        key_proof: prove_key(&x, &ctx, &mut e),
        beacon: [0; 32],
        badge: None,
        look,
    };
    let env = Envelope {
        room: [7; 16],
        seat,
        seq: 0,
        prev: [0; 32],
        seen: 0,
        view: sim.table(0).digest(),
        body,
    };
    (Signed::seal(&env, &key), key)
}

#[test]
fn an_invalid_join_is_dropped_without_locking_the_seat() {
    let mut sim = NetSim::new(cfg(3), 10);
    let (bogus, _) = impostor_join(&sim, 1, false);
    sim.log.push(bogus);
    let verdict = sim.run(&mut bots(3), 50).expect("seat 1 still joins and plays");
    assert_eq!(verdict, Verdict::Clean);
    assert!(sim.incidents.iter().all(|(i, _, r)| *i == 0 && matches!(r, Received::Dropped(_))));
}

#[test]
fn a_host_that_seats_an_impostor_is_caught_by_the_real_player() {
    let mut sim = NetSim::new(cfg(3), 11);
    let (impostor, key) = impostor_join(&sim, 2, true);
    sim.log.push(impostor);
    let _ = sim.settle(); // the real seat 2 drops out of agreement: that's the point
    match sim.table(2).stage() {
        Stage::Halted(reason) => assert!(reason.contains("took my seat"), "{reason}"),
        other => panic!("seat 2 should halt, got {other:?}"),
    }
    // The others see the impostor's key on seat 2: the UI shows key fingerprints so people can
    // compare them out of band.
    assert_eq!(sim.table(0).seat_keys()[2], Some(key.public()));
    assert!(sim.table(0).waiting_on().contains(2), "the impostor never shuffles");
}

#[test]
fn peers_given_different_configs_halt_before_playing() {
    let mut sim = NetSim::new(cfg(3), 12);
    let mut other = cfg(3);
    other.game.flaky = true;
    sim.tables[1] = Table::new(other, 1, Box::new(SeededEntropy::new(5)));
    let _ = sim.settle();
    for seat in 0..3 {
        assert!(
            matches!(sim.table(seat).stage(), Stage::Halted(r) if r.contains("different log")),
            "seat {seat}: {:?}",
            sim.table(seat).stage()
        );
        assert!(sim.table(seat).game().is_none_or(|g| g.shown.iter().all(Option::is_none)));
    }
}

#[test]
fn an_action_cannot_reveal_a_card_dealt_to_someone_else() {
    let lax = TableConfig { game: Config { lax: true, ..Config::default() }, ..cfg(3) };
    let mut sim = NetSim::new(lax, 13);
    sim.settle().expect("deal");
    let theirs = hand(&sim, 1);
    let refused = sim.tables[0].act(&Action::Show(theirs)).expect_err("refused locally");
    assert_eq!(refused.code, "not_dealt_to_you");

    sim.tables[0].cheats.show_any_card = true;
    let msg = sim.tables[0].act(&Action::Show(theirs)).expect("a cheating client sends it");
    sim.send(msg);
    sim.settle().expect("in sync");
    for seat in 0..3 {
        assert_eq!(sim.table(seat).public().get(theirs), None, "seat 1's card stays hidden");
        assert!(sim.table(seat).rejections().iter().any(|(s, r)| *s == 0 && r.contains("dealt")));
    }
    assert!(sim.table(1).shares(theirs).iter().all(|(s, _)| *s != 1), "seat 1 never shared");
}

#[test]
fn a_reloaded_seat_resumes_from_its_secrets_and_the_log() {
    for seed in 0..6 {
        let mut sim = NetSim::new(cfg(4), 100 + seed);
        sim.settle().expect("deal");
        let seat = (seed % 4) as Seat;
        let before = sim.table(seat).private().clone();
        assert_eq!(sim.reload(seat), 0, "nothing was pending");
        assert_eq!(sim.table(seat).private(), &before, "it can read its own hand again");
        let verdict = sim.run(&mut bots(4), 50).unwrap_or_else(|e| panic!("seed {seed}: {e}"));
        assert_eq!(verdict, Verdict::Clean);
        assert!(sim.incidents.is_empty(), "seed {seed}: {:?}", sim.incidents);
    }
}

#[test]
fn a_reloaded_seat_keeps_its_unsent_messages_instead_of_signing_new_ones() {
    let mut sim = NetSim::new(cfg(3), 7);
    // Every Join is at the host but not yet logged.
    sim.collect();
    assert_eq!(sim.reload(1), 1, "its Join was recognised");
    sim.settle().expect("deal");
    // Mid-game: seat 2's shares (or shuffle) are waiting at the host when it reloads.
    sim.collect();
    sim.reload(2);
    let verdict = sim.run(&mut bots(3), 50).expect("plays on");
    assert_eq!(verdict, Verdict::Clean);
    assert!(sim.incidents.is_empty(), "nothing signed twice: {:?}", sim.incidents);
}

#[test]
fn the_host_checks_entries_before_logging_them() {
    let mut sim = NetSim::new(cfg(3), 8);
    sim.settle().expect("deal");
    let t = sim.table(0);
    let old = sim.log[0].clone();
    assert!(t.check(&old).is_err(), "a replay");
    // A seat that claims to have seen a log the host never published.
    let key = Keypair::from_seed([4; 32]);
    let env = Envelope {
        room: [7; 16],
        seat: 1,
        seq: 1,
        prev: sim.log.iter().find(|m| m.open().is_some_and(|e| e.seat == 1)).expect("join").hash(),
        seen: 1,
        view: [9; 32],
        body: Body::Abort { reason: "x".into() },
    };
    assert!(t.check(&Signed::seal(&env, &key)).is_err());
    let mut fresh = NetSim::new(cfg(3), 8);
    let join = fresh.tables[2].poll().remove(0);
    assert_eq!(fresh.table(1).check(&join), Ok(()), "a genuine next entry passes");
}

fn sealed_cfg(seats: u8) -> TableConfig<HighCard> {
    TableConfig { room: [7; 16], seats, game: Config { sealed: true, ..Config::default() } }
}

#[test]
fn sealed_phases_commit_before_anything_is_opened() {
    for seed in 0..4 {
        let mut sim = NetSim::new(sealed_cfg(3), seed);
        let verdict = sim.run(&mut bots(3), 200).expect("ends");
        assert_eq!(verdict, Verdict::Clean);
        assert!(sim.incidents.is_empty(), "{:?}", sim.incidents);
        let bodies: Vec<Body> = sim.log.iter().filter_map(Signed::open).map(|e| e.body).collect();
        let last_commit =
            bodies.iter().rposition(|b| matches!(b, Body::Commit { .. })).expect("commits");
        let first_open = bodies
            .iter()
            .position(|b| matches!(b, Body::Action { salt: Some(_), .. }))
            .expect("openings");
        assert_eq!(bodies.iter().filter(|b| matches!(b, Body::Commit { .. })).count(), 3);
        assert!(last_commit < first_open, "every seat committed before any action was shown");
        let winner = sim.table(0).game().and_then(|g| g.winner);
        assert!(sim.tables.iter().all(|t| t.game().and_then(|g| g.winner) == winner));
    }
}

#[test]
fn a_seat_that_reloads_after_committing_still_opens_its_action() {
    let mut sim = NetSim::new(sealed_cfg(2), 9);
    let mut b = bots(2);
    sim.step(&mut b).expect("one seat commits");
    let committed: Vec<u8> = (0..2).filter(|&s| !sim.table(s).can_act()).collect();
    assert_eq!(committed.len(), 1);
    sim.reload(committed[0]);
    assert!(!sim.table(committed[0]).can_act(), "the reloaded seat knows it committed");
    let verdict = sim.run(&mut b, 50).expect("ends");
    assert_eq!(verdict, Verdict::Clean);
    assert!(sim.incidents.iter().all(|(_, _, r)| *r == Received::Accepted), "{:?}", sim.incidents);
}

/// Deals, then has `shown` seats show their card, so the table waits on the rest.
fn waiting_after(seats: u8, seed: u64, shown: &[Seat]) -> NetSim<HighCard> {
    waiting_with(cfg(seats), seed, shown)
}

fn waiting_with(cfg: TableConfig<HighCard>, seed: u64, shown: &[Seat]) -> NetSim<HighCard> {
    let mut sim = NetSim::new(cfg, seed);
    sim.settle().expect("dealt");
    for &s in shown {
        let t = &sim.tables[s as usize];
        let show = t.game().expect("game").legal_actions(t.private())[0].clone();
        let msg = sim.tables[s as usize].act(&show).expect("act");
        sim.send(msg);
        sim.settle().expect("shown");
    }
    sim
}

fn vote(sim: &mut NetSim<HighCard>, voter: Seat, seats: &[Seat]) {
    let msg = sim.tables[voter as usize].stall(seats.iter().copied().collect()).expect("vote");
    sim.send(msg);
    sim.settle().expect("in sync");
}

#[test]
fn one_vote_cannot_end_a_game() {
    // The host (or any one seat) can't frame a player: everyone else must agree.
    let mut sim = waiting_after(3, 31, &[0]);
    vote(&mut sim, 1, &[2]);
    assert!(matches!(sim.stage(), Stage::Idle), "{:?}", sim.stage());
    let v = sim.table(0).stall_vote().expect("a vote is open");
    assert_eq!(
        (v.seats, v.voted, v.needed),
        (SeatSet::one(2), SeatSet::one(1), [0, 1].into_iter().collect())
    );
    vote(&mut sim, 0, &[2]);
    assert!(
        matches!(sim.stage(), Stage::Done { verdict: Verdict::Abandoned(s), .. } if *s == SeatSet::one(2)),
        "{:?}",
        sim.stage()
    );
}

#[test]
fn a_vote_must_name_seats_the_table_waits_on_and_not_the_voter() {
    let mut sim = waiting_after(3, 31, &[0]);
    assert!(sim.tables[1].stall(SeatSet::one(0)).is_err(), "seat 0 already moved");
    assert!(sim.tables[1].stall(SeatSet::one(1)).is_err(), "can't vote against yourself");
    assert!(sim.tables[1].stall(SeatSet::EMPTY).is_err());
    assert!(sim.table(0).stall_vote().is_none());
}

#[test]
fn a_vote_lapses_when_the_named_seat_moves() {
    let mut sim = waiting_after(3, 31, &[0]);
    vote(&mut sim, 1, &[2]);
    assert!(sim.table(0).stall_vote().is_some());
    let t = &sim.tables[2];
    let show = t.game().expect("game").legal_actions(t.private())[0].clone();
    let msg = sim.tables[2].act(&show).expect("act");
    sim.send(msg);
    sim.settle().expect("shown");
    assert!(sim.table(0).stall_vote().is_none(), "seat 2 is here after all");
}

#[test]
fn a_vote_by_a_minority_ends_without_a_winner() {
    // Two of four vote that the other two hold up the table: that ends the game, but two
    // seats can't make two others forfeit.
    let mut sim = waiting_after(4, 33, &[0, 1]);
    vote(&mut sim, 0, &[2, 3]);
    vote(&mut sim, 1, &[2, 3]);
    assert!(
        matches!(sim.stage(), Stage::Done { verdict: Verdict::NoContest, .. }),
        "{:?}",
        sim.stage()
    );
}

#[test]
fn a_seat_handed_over_to_a_bot_plays_on() {
    let mut sim = NetSim::new(cfg(4), 32);
    sim.settle().expect("dealt");
    let msg = sim.tables[3].handover();
    let real = match msg.open().expect("env").body {
        Body::Handover { seed } => seed,
        _ => panic!("not a handover"),
    };
    sim.send(msg);
    sim.settle().expect("in sync");
    assert!(sim.tables.iter().all(|t| t.handed_over().contains(3)));
    // The seed is public now, so anyone can sign as seat 3: nothing signed as it counts.
    sim.reload_with(3, &Secrets::from_seed(real));
    let forged = sim.tables[3].abort("back to wreck the game");
    let why = sim.table(0).check(&forged).expect_err("refused");
    assert!(why.contains("handed"), "{why}");
    sim.send(forged);
    sim.settle().expect("in sync");
    // Every replica plays seat 3 itself, identically; nobody hosts a bot for it.
    let verdict = sim.run(&mut bots(4), 200).expect("ends");
    assert_eq!(verdict, Verdict::Clean);
}

#[test]
fn a_handed_seat_is_played_through_sealed_phases_and_draws() {
    for seed in 0..4 {
        let mut sim = NetSim::new(sealed_cfg(3), 60 + seed);
        sim.settle().expect("dealt");
        let msg = sim.tables[1].handover();
        sim.send(msg);
        let verdict = sim.run(&mut bots(3), 200).unwrap_or_else(|e| panic!("seed {seed}: {e}"));
        assert_eq!(verdict, Verdict::Clean, "seed {seed}");
    }
}

#[test]
fn a_game_that_draws_more_than_it_declared_halts() {
    let cfg = TableConfig {
        room: [7; 16],
        seats: 2,
        game: Config { undeclared_draws: true, ..Config::default() },
    };
    let mut sim = NetSim::new(cfg, 33);
    let err = sim.run(&mut bots(2), 50).expect_err("halts");
    assert!(err.to_string().contains("declared"), "{err}");
}

/// Everyone but `cheat` commits honestly to its card; the cheat commits to `card`.
fn sealed_round(mut sim: NetSim<HighCard>, cheat: Seat, card: CardRef) -> NetSim<HighCard> {
    sim.settle().expect("dealt");
    for seat in 0..sim.tables.len() as Seat {
        let card = if seat == cheat { card } else { hand(&sim, seat) };
        let msg = sim.tables[seat as usize].act(&Action::Show(card)).expect("commits");
        sim.send(msg);
    }
    sim.settle().expect("settles");
    sim
}

#[test]
fn a_sealed_action_the_rules_refuse_is_never_committed_by_an_honest_client() {
    let mut sim = NetSim::new(sealed_cfg(3), 4);
    sim.settle().expect("dealt");
    let theirs = hand(&sim, 0);
    let err = sim.tables[1].act(&Action::Show(theirs)).expect_err("not its card");
    assert_eq!(err.code, "not_your_card");
    assert!(sim.table(1).can_act(), "nothing was committed: it may still choose");
    let mine = hand(&sim, 1);
    assert!(sim.tables[1].act(&Action::Show(mine)).is_ok());
}

#[test]
fn opening_a_sealed_action_the_rules_refuse_is_cheating() {
    for seats in 3..=4 {
        let mut sim = NetSim::new(sealed_cfg(seats), 4);
        sim.settle().expect("dealt");
        sim.tables[1].cheats.commit_anything = true;
        let theirs = hand(&sim, 0);
        let sim = sealed_round(sim, 1, theirs);
        assert_eq!(sim.verdict(), Some(Verdict::Cheated(1)));
        // Judged before anything was applied: the others' cards never came out.
        assert!(sim.table(0).game().expect("game").shown.iter().all(Option::is_none));
    }
}

#[test]
fn a_seat_isnt_blamed_for_what_another_seats_action_did_to_its_own() {
    let mut cfg = sealed_cfg(3);
    cfg.game.clash = true;
    for seed in 0..6 {
        let mut sim = NetSim::new(cfg.clone(), seed);
        sim.settle().expect("dealt");
        let mine = hand(&sim, 1);
        let mut sim = sealed_round(sim, 1, mine);
        assert_eq!(sim.verdict(), None, "seat 1 did nothing wrong");
        assert_eq!(sim.table(0).rejections().len(), 1);
        assert_eq!(sim.table(0).waiting_on().iter().collect::<Vec<_>>(), vec![1]);
        // It chooses again, reloading before and after the commit.
        sim.reload(1);
        let msg = sim.tables[1].act(&Action::Show(mine)).expect("may again");
        sim.send(msg);
        sim.reload(1);
        assert_eq!(sim.run(&mut bots(3), 50).expect("ends"), Verdict::Clean);
    }
}

#[test]
fn seats_reloading_between_commit_and_opening_are_never_blamed() {
    for seed in 0..8 {
        let mut sim = NetSim::new(sealed_cfg(3), seed);
        sim.settle().expect("dealt");
        for seat in [2, 0, 1] {
            let card = hand(&sim, seat);
            let msg = sim.tables[seat as usize].act(&Action::Show(card)).expect("commits");
            sim.send(msg);
            sim.reload(seat);
            sim.collect();
            sim.reload(2);
        }
        assert_eq!(sim.run(&mut bots(3), 50).expect("ends"), Verdict::Clean, "seed {seed}");
        assert!(sim.table(0).rejections().is_empty());
    }
}

#[test]
fn an_opening_that_differs_from_its_commitment_is_refused() {
    let mut sim = NetSim::new(sealed_cfg(2), 10);
    sim.tables[0].cheats.switch_sealed = true;
    let err = sim.run(&mut bots(2), 50).expect_err("stuck on seat 0");
    assert!(err.to_string().contains("waiting") || err.to_string().contains("stuck"), "{err}");
    assert!(sim.incidents.iter().any(|(_, _, r)| {
        matches!(r, Received::Rejected(why) if why.contains("doesn't match its commitment"))
    }));
    assert!(sim.table(1).waiting_on().contains(0), "the table still waits on seat 0's opening");
}

fn matching_cfg(seats: u8) -> TableConfig<HighCard> {
    TableConfig { room: [7; 16], seats, game: Config { matching: true, ..Config::default() } }
}

#[test]
fn a_match_round_tells_only_whether_each_card_is_the_face() {
    for seed in 0..6 {
        let mut sim = NetSim::new(matching_cfg(4), seed);
        sim.settle().expect("deal and match");
        let game = sim.table(0).game().expect("game").clone();
        let hits = game.matched.clone().expect("matched");
        for owner in 0..4u8 {
            let card = hand(&sim, owner);
            let truth = sim.table(owner).private().get(card).expect("own card");
            let hit = hits[owner as usize];
            assert_eq!(hit, truth.0 == 0, "seed {seed}: seat {owner}'s answer is true");
            for viewer in 0..4u8 {
                let public = sim.table(viewer).public().get(card);
                // A hit is shown to everyone; a miss stays hidden from all but its holder.
                assert_eq!(public.is_some(), hit, "seed {seed}: seat {viewer} on {owner}");
            }
            // The hit's proof doubles as the holder's share: the card opens with all shares.
            let t = sim.table(0);
            let shares: Vec<_> = t.shares(card).into_iter().map(|(_, d)| d).collect();
            assert_eq!(shares.len(), if hit { 4 } else { 3 });
        }
        let verdict = sim.run(&mut bots(4), 50).expect("plays on");
        assert_eq!(verdict, Verdict::Clean);
        assert!(sim.incidents.is_empty(), "seed {seed}: {:?}", sim.incidents);
    }
}

#[test]
fn a_seat_lying_in_a_match_round_is_refused_and_blamed() {
    // Over these seeds seat 1 holds both faces: a false "hit" and a false "miss" are both tried.
    let mut lied = [false, false];
    for seed in 0..6 {
        let mut sim = NetSim::new(matching_cfg(3), seed);
        sim.tables[1].cheats.lie_matches = true;
        sim.settle().expect("in sync");
        let card = hand(&sim, 1);
        let truth = sim.table(1).private().get(card).expect("own card");
        lied[truth.0 as usize] = true;
        assert!(matches!(sim.stage(), Stage::Batch(_)), "seed {seed}: the match can't finish");
        assert_eq!(sim.table(0).waiting_on().iter().collect::<Vec<_>>(), vec![1], "seed {seed}");
        assert!(
            sim.table(2).rejections().iter().any(|(s, r)| *s == 1 && r.contains("bad match proof"))
        );
    }
    assert_eq!(lied, [true, true], "both lies were tried");
}

// ---- badges (what a seat's account owns) ------------------------------------------------------

fn token_for(
    server: &Keypair,
    seat_key: &agora_crypto::sign::PublicKeyBytes,
    items: &[&str],
) -> String {
    agora_protocol::badge::issue(
        server,
        &agora_protocol::badge::Claims {
            kid: "k1".into(),
            key: hex(&seat_key.0),
            items: items.iter().map(|s| s.to_string()).collect(),
        },
    )
}

#[test]
fn every_seat_sees_the_same_verified_badges() {
    let server = Keypair::from_seed([40; 32]);
    let keys = vec![("k1".to_string(), server.public())];
    let mut sim = NetSim::new(cfg(3), 12);
    let token = token_for(&server, &sim.secrets[0].signing_key(), &["back-ember"]);
    sim.tables[0].set_badge(token.clone());
    // Seat 1 copied seat 0's token: it names seat 0's key.
    sim.tables[1].set_badge(token);
    let verdict = sim.run(&mut bots(3), 50).expect("badges never get in the way");
    assert_eq!(verdict, Verdict::Clean);
    for viewer in 0..3 {
        let seen = sim.table(viewer).badges(&keys);
        assert_eq!(seen[0].as_ref().map(|c| c.items.clone()), Some(vec!["back-ember".into()]));
        assert_eq!(seen[1], None, "a copied token shows nothing");
        assert_eq!(seen[2], None, "no badge");
    }
}

#[test]
fn an_oversized_badge_is_dropped() {
    let mut sim = NetSim::new(cfg(3), 13);
    sim.tables[2].set_badge("x".repeat(agora_protocol::badge::MAX_TOKEN_BYTES + 1));
    let join = sim.tables[2].poll().remove(0);
    assert_eq!(sim.table(0).check(&join), Err("badge too large".into()));
}

// ---- looks (the skins a seat asks to show) ----------------------------------------------------

#[test]
fn every_seat_sees_the_same_looks() {
    let mut sim = NetSim::new(cfg(3), 14);
    sim.tables[0].set_look(vec!["marchwall-lowpoly".into()]);
    sim.tables[2].set_look(vec!["marchwall-steampunk".into()]);
    // An odd id: the whole look is dropped before it is sent.
    sim.tables[1].set_look(vec!["Not An Id".into()]);
    let verdict = sim.run(&mut bots(3), 50).expect("looks never get in the way");
    assert_eq!(verdict, Verdict::Clean);
    let want: Vec<Vec<String>> =
        vec![vec!["marchwall-lowpoly".into()], vec![], vec!["marchwall-steampunk".into()]];
    for viewer in 0..3 {
        assert_eq!(sim.table(viewer).looks(), want);
    }
}

#[test]
fn an_oversized_or_odd_look_is_refused() {
    let sim = NetSim::new(cfg(3), 15);
    let many = vec!["a".to_string(); agora_protocol::MAX_LOOK + 1];
    let long = vec!["a".repeat(agora_protocol::MAX_LOOK_ID + 1)];
    let odd = vec!["Back".to_string()];
    let empty = vec![String::new()];
    for look in [many, long, odd, empty] {
        let (join, _) = forged_join(&sim, 1, true, look.clone());
        assert_eq!(sim.table(0).check(&join), Err("look too large".into()), "{look:?}");
    }
    let fine = vec!["a".to_string(); agora_protocol::MAX_LOOK];
    let (join, _) = forged_join(&sim, 1, true, fine);
    assert_eq!(sim.table(0).check(&join), Ok(()));
}

// ---- voting a player off the table -------------------------------------------------------------

fn kick(sim: &mut NetSim<HighCard>, voter: Seat, seat: Seat) {
    let msg = sim.tables[voter as usize].kick(seat).expect("kick vote");
    sim.send(msg);
    sim.settle().expect("in sync");
}

fn show(sim: &mut NetSim<HighCard>, seat: Seat) -> Result<Signed, agora_core::RuleError> {
    let t = &sim.tables[seat as usize];
    let action = t.game().expect("game").legal_actions(t.private())[0].clone();
    sim.tables[seat as usize].act(&action)
}

#[test]
fn removing_a_player_needs_every_other_person() {
    let mut sim = waiting_after(4, 41, &[0]);
    kick(&mut sim, 0, 2);
    kick(&mut sim, 1, 2);
    let v = sim.table(3).kick_vote().expect("a vote is open");
    assert_eq!(
        (v.seat, v.voted, v.needed),
        (2, [0, 1].into_iter().collect(), [0, 1, 3].into_iter().collect())
    );
    assert!(sim.tables.iter().all(|t| t.kicked().is_empty()), "two of three isn't enough");
    kick(&mut sim, 3, 2);
    assert!(sim.tables.iter().all(|t| t.kicked() == SeatSet::one(2)));
    assert!(sim.table(0).kick_vote().is_none(), "the vote is done");
}

#[test]
fn a_kick_vote_must_name_another_person_during_a_game() {
    let mut sim = NetSim::new(cfg(3), 42);
    assert!(sim.tables[0].kick(1).is_err(), "no game yet");
    sim.settle().expect("dealt");
    assert!(sim.tables[0].kick(0).is_err(), "can't vote yourself off");
    let msg = sim.tables[2].handover();
    sim.send(msg);
    sim.settle().expect("in sync");
    assert!(sim.tables[0].kick(2).is_err(), "a bot plays seat 2");
    assert!(sim.tables[2].kick(0).is_err(), "seat 2's player left: it doesn't vote");
    let lone = sim.tables[0].kick(1).expect_err("two people left");
    assert!(lone.message.contains("two others"), "{lone:?}");
}

/// With two people (and bots) left, one can't throw the other out, nor make them forfeit
/// alone: a stall vote by one of two ends without a winner.
#[test]
fn one_of_two_people_cannot_remove_or_beat_the_other() {
    let mut sim = waiting_after(3, 45, &[0]);
    let msg = sim.tables[2].handover();
    sim.send(msg);
    sim.settle().expect("in sync");
    assert!(sim.tables[0].kick(1).is_err());
    assert!(sim.tables[1].kick(0).is_err());
}

#[test]
fn a_removed_seat_cannot_act_but_its_bot_plays_on() {
    let mut sim = waiting_after(3, 43, &[0]);
    kick(&mut sim, 0, 2);
    // A move signed before the vote completes but logged after it is refused by everyone.
    let msg = show(&mut sim, 2).expect("signs");
    kick(&mut sim, 1, 2);
    assert!(sim.tables[0].waiting_on().contains(2));
    assert!(!sim.tables[2].can_act(), "a removed seat is offered no moves");
    sim.send(msg);
    sim.settle().expect("in sync");
    assert!(
        sim.tables.iter().all(|t| t.game().expect("game").waiting().contains(2)),
        "seat 2's card wasn't shown"
    );
    assert!(sim.tables[0].waiting_on().contains(2), "still waiting on the handover");
    // An honest client hands the seat over and a bot finishes the game.
    sim.reload(2);
    let msg = sim.tables[2].handover();
    sim.send(msg);
    sim.settle().expect("in sync");
    // Every replica played seat 2's move at once; the removed player, still holding its key,
    // can't act or quit any more.
    assert!(sim.tables.iter().all(|t| !t.game().expect("game").waiting().contains(2)));
    assert!(!sim.tables[2].can_act());
    let quit = sim.tables[2].abort("spite");
    sim.send(quit);
    assert_eq!(sim.run(&mut bots(3), 200).expect("ends"), Verdict::Clean);
}

#[test]
fn a_removed_seat_that_never_hands_over_forfeits_by_the_stall_vote() {
    // Seat 0 already showed its card: only the removal keeps the table waiting on it.
    let mut sim = waiting_after(3, 44, &[0]);
    kick(&mut sim, 1, 0);
    kick(&mut sim, 2, 0);
    assert!(sim.tables.iter().all(|t| t.waiting_on().contains(0)));
    vote(&mut sim, 1, &[0]);
    // It can't end the game for everyone, or clear the vote against it by talking.
    let quit = sim.tables[0].abort("spite");
    sim.send(quit);
    sim.settle().expect("in sync");
    assert!(matches!(sim.stage(), Stage::Idle | Stage::Batch(_)), "{:?}", sim.stage());
    assert!(sim.table(1).stall_vote().is_some(), "the vote stands");
    assert!(sim.tables[0].stall(SeatSet::one(2)).is_err(), "a removed seat doesn't vote");
    vote(&mut sim, 2, &[0]);
    assert!(
        matches!(sim.stage(), Stage::Done { verdict: Verdict::Abandoned(s), .. } if *s == SeatSet::one(0)),
        "{:?}",
        sim.stage()
    );
}

fn hand_over(sim: &mut NetSim<HighCard>, seat: Seat) {
    let msg = sim.tables[seat as usize].handover();
    sim.send(msg);
    sim.settle().expect("in sync");
}

#[test]
fn a_voter_who_hands_over_does_not_block_the_vote() {
    // Seat 0 votes and then leaves; its stale vote must not keep the others' vote from ending.
    let mut sim = waiting_after(4, 33, &[0, 1]);
    vote(&mut sim, 0, &[2, 3]);
    hand_over(&mut sim, 0);
    vote(&mut sim, 1, &[2, 3]);
    assert!(matches!(sim.stage(), Stage::Done { .. }), "{:?}", sim.stage());
}

#[test]
fn a_vote_completed_by_a_handover_ends_the_game() {
    // Seat 0 voted; seat 1, the only other voter needed, hands over instead of voting.
    let mut sim = waiting_after(4, 33, &[0, 1]);
    vote(&mut sim, 0, &[2, 3]);
    hand_over(&mut sim, 1);
    assert!(matches!(sim.stage(), Stage::Done { .. }), "{:?}", sim.stage());
}

#[test]
fn rejected_messages_do_not_clear_votes_against_their_author() {
    let lax = TableConfig { game: Config { lax: true, ..Config::default() }, ..cfg(3) };
    let mut sim = waiting_with(lax, 31, &[0]);
    vote(&mut sim, 1, &[2]);
    // Seat 2 is waited on; it posts an action every peer rejects (seat 1's card).
    let theirs = hand(&sim, 1);
    sim.tables[2].cheats.show_any_card = true;
    let msg = sim.tables[2].act(&Action::Show(theirs)).expect("signed");
    sim.send(msg);
    sim.settle().expect("in sync");
    assert!(sim.table(0).stall_vote().is_some(), "a refused move doesn't show the seat is here");
}

fn peek_cfg() -> TableConfig<HighCard> {
    TableConfig { game: Config { peek: true, ..Config::default() }, ..cfg(3) }
}

fn top_of_deck(sim: &NetSim<HighCard>) -> CardRef {
    sim.table(0).game().expect("game").zones.cards(Zone::Deck)[0]
}

#[test]
fn a_card_shown_privately_to_two_seats_in_one_batch_stays_private() {
    // Seat 2's share opens the card for seat 1 and seat 1's for seat 2: grouped into one
    // round, every share would be out. The second showing must re-key it first.
    let mut sim = NetSim::new(peek_cfg(), 21);
    sim.settle().expect("dealt");
    let top = top_of_deck(&sim);
    assert_eq!(sim.table(0).public().get(top), None);
    let shared: Vec<Seat> = sim.table(0).shares(top).iter().map(|(s, _)| *s).collect();
    assert!(shared.len() < 3, "every share of {top:?} is public: {shared:?}");
    let verdict = sim.run(&mut bots(3), 100).expect("ends");
    assert_eq!(verdict, Verdict::Clean);
}

/// Logs nothing a seat sends of one kind.
struct Withhold {
    seat: Seat,
    rekeys: bool,
}

impl Host for Withhold {
    fn sequence(&mut self, incoming: Vec<Signed>, _: &mut SplitMix64) -> Vec<Signed> {
        incoming
            .into_iter()
            .filter(|m| {
                !(self.rekeys
                    && m.open().is_some_and(|e| {
                        e.seat == self.seat && matches!(e.body, Body::Rekey { .. })
                    }))
            })
            .collect()
    }
}

#[test]
fn a_seat_that_hands_over_while_owing_a_rekey_does_not_jam_the_table() {
    // Seat 1's rekey never reaches the log; it reloads and leaves, signing its handover before
    // it signs the rekey again (which the host never logs either).
    let host = Withhold { seat: 1, rekeys: true };
    let mut sim = NetSim::with_host(peek_cfg(), 21, Box::new(host));
    sim.settle().expect("in sync");
    assert!(sim.table(0).waiting_on().contains(1), "the table waits on seat 1's rekey");
    sim.reload(1);
    let msg = sim.tables[1].handover();
    sim.send(msg);
    let verdict = sim.run(&mut bots(3), 100).expect("ends");
    assert_eq!(verdict, Verdict::Clean);
}

#[test]
fn a_handed_seat_whose_commitment_does_not_open_is_played_by_the_bot() {
    let mut sim = NetSim::new(sealed_cfg(3), 5);
    sim.settle().expect("dealt");
    sim.tables[0].cheats.garble_seal = true;
    let t = &sim.tables[0];
    let show = t.game().expect("game").legal_actions(t.private())[0].clone();
    let msg = sim.tables[0].act(&show).expect("commit");
    sim.send(msg);
    sim.settle().expect("committed");
    hand_over(&mut sim, 0);
    let verdict = sim.run(&mut bots(3), 100).expect("ends");
    assert_eq!(verdict, Verdict::Clean);
}
