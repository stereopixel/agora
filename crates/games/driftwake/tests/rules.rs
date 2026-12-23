//! Scenario tests on stacked deals, one or more per rule (`RULES.md`).

mod common;

use agora_core::{CardId, Game};
use common::*;
use game_driftwake::cards::{self, Crew, Goal, Kind, Mod, OBJECTIVE_BASE, Req};
use game_driftwake::*;

fn give_objective(t: &mut T, seat: u8, goal: Goal) -> Shown {
    let face = OBJECTIVE_BASE + goal as u16;
    let (card, from) =
        t.g.zones
            .cards(Zone::AmbDeck)
            .iter()
            .map(|&c| (c, Zone::AmbDeck))
            .chain((0..t.g.seats).flat_map(|s| {
                t.g.zones.cards(Zone::Objectives(s)).iter().map(move |&c| (c, Zone::Objectives(s)))
            }))
            .find(|&(c, _)| t.pk.get(c) == Some(CardId(face)))
            .expect("objective");
    t.g.zones.move_card(card, from, Zone::Objectives(seat)).expect("move");
    Shown { card, face }
}

fn how_req(r: Req) -> How {
    How { req: Some(r), ..How::default() }
}

// ---- D2 Setup ---------------------------------------------------------------------------------

#[test]
fn d2_setup() {
    let t = T::new(4);
    for s in 0..4 {
        assert_eq!(t.g.hand(s).len(), 5, "D2.1 five cards in hand");
        assert_eq!(t.g.zones.len(Zone::Draw(s)), 5);
        assert_eq!(t.g.players[s as usize].kinds, [3, 2, 2, 2, 0, 0, 1], "D2.1 starting deck");
        assert_eq!(t.credits(s), 2, "D2.1 two Credits");
        assert_eq!(t.g.zones.len(Zone::Objectives(s)), 2, "D2.4 keep two");
    }
    assert!(t.g.board.iter().all(|j| j.is_some_and(|j| cards::contract_def(j).dice <= 2)), "D2.3");
    assert!(t.g.armory.iter().all(Option::is_some), "D2.2 six ship parts");
    assert_eq!(t.g.zones.len(Zone::CrewRow), 3, "D2.2 three crew");
    assert_eq!(t.g.zones.len(Zone::AmbDeck), 23 - 8, "D2.4 the third goes back under");
    assert_eq!(t.g.zones.len(Zone::MercRow), 0, "no hired hands with 4");
}

#[test]
fn d2_6_two_players_add_hired_hands() {
    let t = T::new(2);
    assert_eq!(t.g.zones.len(Zone::MercRow), 5, "D12.1 five dealt");
    assert_eq!(t.g.zones.len(Zone::MercDeck), 15 - 5);
}

// ---- D4 Planning ------------------------------------------------------------------------------

#[test]
fn d4_1_a_contract_swap_costs_one_credits_once() {
    let mut t = T::new(3);
    let old = t.g.board[2];
    t.ok(0, Action::SwapContract { slot: 2 });
    assert_eq!(t.credits(0), 1);
    assert_ne!(t.g.board[2], old);
    assert_eq!(t.g.contracts.bottom, vec![old.expect("contract")], "under the deck");
    assert_eq!(t.refused(0, Action::SwapContract { slot: 3 }), "swapped");
}

#[test]
fn d4_4_stay_at_base() {
    let mut t = T::new(3);
    t.ok(0, Action::StayAtBase);
    assert_eq!(t.credits(0), 3, "D4.4.2");
    assert_eq!(t.g.zones.len(Zone::Objectives(0)), 4, "D4.4.1 draws two");
    assert_eq!(t.refused(0, Action::Done), "wrong_phase", "keep one first");
    let first_held = t.g.zones.cards(Zone::Objectives(0))[0];
    assert_eq!(t.refused(0, Action::KeepObjectives { drop: first_held }), "not_drawn");
    let drop = t.g.zones.cards(Zone::Objectives(0))[3];
    t.ok(0, Action::KeepObjectives { drop });
    assert_eq!(t.g.zones.len(Zone::Objectives(0)), 3);
    // D4.4.4: a free replacement.
    t.ok(0, Action::SwapContract { slot: 0 });
    assert_eq!(t.credits(0), 3);
    assert_eq!(t.phase(), "buying", "D4.4.5");
}

#[test]
fn d4_3_1_two_negotiations_then_alone_or_base() {
    let mut t = T::new(3);
    t.ok(0, Action::Negotiate { slot: 0 });
    t.ok(0, Action::GiveUp);
    t.ok(0, Action::Negotiate { slot: 0 });
    t.ok(0, Action::GiveUp);
    assert_eq!(t.refused(0, Action::Negotiate { slot: 1 }), "negotiated");
    assert!(t.g.board[0].is_some(), "D4.3.2 a failed negotiation's contract stays");
    t.hand(0, &[]);
    t.contract(0, "Core Breach");
    t.ok(0, Action::Solo { slot: 0 });
}

#[test]
fn d4_solo_has_no_one_to_negotiate_with() {
    let mut t = T::new(1);
    assert_eq!(t.refused(0, Action::Negotiate { slot: 0 }), "alone");
}

// ---- D5 Negotiation ---------------------------------------------------------------------------

fn shares(list: &[(u8, u8, u8, u8, u8)]) -> Vec<Share> {
    list.iter()
        .map(|&(seat, prestige, credits, bonus, dice)| Share {
            seat,
            prestige,
            credits,
            bonus,
            dice,
        })
        .collect()
}

#[test]
fn d5_1_terms_share_out_exactly_the_contract() {
    let mut t = T::new(3);
    t.contract(0, "Rival Crew"); // 1 Prestige, 3 Credits, 1 die
    t.ok(0, Action::Negotiate { slot: 0 });
    let short = shares(&[(0, 1, 2, 0, 1), (1, 0, 0, 0, 0)]);
    assert_eq!(t.refused(0, Action::Propose { shares: short }), "terms");
    let alone = shares(&[(0, 1, 3, 0, 1)]);
    assert_eq!(t.refused(0, Action::Propose { shares: alone }), "terms", "D5.4 needs an ally");
    t.ok(0, Action::Propose { shares: shares(&[(0, 1, 1, 0, 1), (1, 0, 2, 0, 0)]) });
}

#[test]
fn d5_4_everyone_named_accepts_before_launch() {
    let mut t = T::new(3);
    t.contract(0, "Rival Crew");
    t.ok(0, Action::Negotiate { slot: 0 });
    t.ok(
        0,
        Action::Propose { shares: shares(&[(0, 1, 1, 0, 1), (1, 0, 1, 0, 0), (2, 0, 1, 0, 0)]) },
    );
    let launch = Action::Launch { id: 1, order: vec![0, 1, 2] };
    assert_eq!(t.refused(0, launch.clone()), "not_agreed");
    t.ok(1, Action::Accept { id: 1 });
    assert_eq!(t.refused(0, launch.clone()), "not_agreed");
    assert_eq!(t.g.holding().iter().collect::<Vec<_>>(), vec![0, 2], "the table waits on 2");
    t.ok(2, Action::Decline { id: 1 });
    assert_eq!(t.refused(0, launch), "no_proposal", "a decline ends the proposal");
    // An ally proposes; the Mission Leader must accept it too.
    t.ok(1, Action::Propose { shares: shares(&[(0, 1, 1, 0, 0), (1, 0, 2, 0, 1)]) });
    assert_eq!(t.refused(0, Action::Launch { id: 2, order: vec![0, 1] }), "not_agreed");
    t.ok(0, Action::Accept { id: 2 });
    t.ok(0, Action::Launch { id: 2, order: vec![1, 0] });
    assert_eq!(t.run().floor, 1, "D14.3 the first in the Mission Leader's order holds the floor");
}

#[test]
fn d5_5_an_ally_is_paid_whether_or_not_it_helped() {
    let mut t = T::new(3);
    t.contract(0, "Core Breach"); // R1 S1, 3 Credits
    t.ok(0, Action::Negotiate { slot: 0 });
    t.ok(0, Action::Propose { shares: shares(&[(0, 0, 1, 0, 0), (1, 0, 2, 0, 0)]) });
    t.ok(1, Action::Accept { id: 1 });
    let h = t.hand(0, &[R, S, M]);
    t.ok(0, Action::Launch { id: 1, order: vec![0, 1] });
    t.play(0, h[0]);
    t.play(0, h[1]);
    t.pass(0);
    t.pass(1);
    assert_eq!((t.credits(0), t.credits(1)), (3, 4));
    assert_eq!(t.g.hand(1).len(), 5, "D8.4.3 an ally draws a fresh hand");
}

// ---- D6, D7 Execution -------------------------------------------------------------------------

#[test]
fn d6_4_cards_cost_actions_and_reactors_give_two() {
    let mut t = T::new(3);
    let h = t.hand(0, &[D1, S, R, D1]);
    t.solo("Odd Reading", &[]); // R1 D1
    assert_eq!(t.work(0).actions, 1, "D6.4 one Action to start");
    t.play(0, h[0]);
    assert_eq!(t.refused(0, Action::Play { card: h[1], how: How::default() }), "no_actions");
    // D6.4.1: a Reactor costs an Action too, so none can be played either.
    assert_eq!(t.refused(0, Action::Play { card: h[2], how: How::default() }), "no_actions");
}

#[test]
fn d7_1_d7_2_reactor_and_thruster() {
    let mut t = T::new(3);
    let h = t.hand(0, &[R, T_]);
    t.stack(0, &[S, D2]);
    t.solo("Slaver Raid", &[]); // T1 D1
    t.play(0, h[0]);
    assert_eq!(t.work(0).actions, 2);
    t.play(0, h[1]);
    assert_eq!(t.g.hand(0).len(), 2, "D7.2 draw two");
    assert_eq!(t.left()[Req::Thruster.idx()], 0);
}

#[test]
fn d3_4_an_empty_draw_pile_is_the_discard_shuffled() {
    let mut t = T::new(3);
    let h = t.hand(0, &[R, T_]);
    t.discard(0, &[S, M, D1]);
    t.solo("Slaver Raid", &[]);
    t.play(0, h[0]);
    t.play(0, h[1]);
    assert_eq!(t.g.hand(0).len(), 2);
    assert_eq!(t.g.zones.len(Zone::Draw(0)), 1);
    assert_eq!(t.g.zones.len(Zone::Discard(0)), 0);
}

#[test]
fn d7_3_d8_3_shields_block_and_hazard_costs_prestige() {
    let mut t = T::new(3);
    t.g.players[0].prestige = 3;
    let h = t.hand(0, &[R, S, D2, M]);
    t.solo("Rival Crew", &[2]); // S1 D2, 1 die
    assert_eq!(t.work(0).dice.len(), 1, "D6.2 the Mission Leader rolls every die alone");
    t.play(0, h[0]);
    t.play(0, h[1]);
    t.play(0, h[2]);
    assert_eq!(t.work(0).hazard(), 1);
    t.pass(0);
    // D8.2 then D8.3: 3 + 1 − 1.
    assert_eq!(t.prestige(0), 3);
    assert_eq!(t.credits(0), 5);
    // D14.12: both are counted, the pay and what the hazard took.
    let from = t.g.tally().from[0];
    assert_eq!((from.contracts, from.objectives, from.hazard), (1, 0, 1));
}

#[test]
fn d8_3_prestige_never_below_zero_and_failure_still_costs() {
    let mut t = T::new(3);
    t.hand(0, &[M]);
    t.solo("Rival Crew", &[2]);
    t.pass(0);
    assert_eq!(t.prestige(0), 0);
    assert!(
        t.g.events.iter().any(|e| matches!(e, Event::Hazard { seat: 0, lost: 0 })),
        "the event says what was lost, not the hazard taken"
    );
    assert_eq!(t.credits(0), 2, "D8.5 no rewards");
    assert_eq!(t.phase(), "buying");
    assert_eq!(
        t.g.contract_discard,
        vec![contract_id("Rival Crew")],
        "D8.4.2 the contract is discarded"
    );
    assert!(t.g.board[0].is_some(), "and replaced");
}

#[test]
fn d6_5_the_floor_passes_along_the_order() {
    let mut t = T::new(4);
    t.contract(0, "Core Breach");
    t.ok(0, Action::Negotiate { slot: 0 });
    t.ok(
        0,
        Action::Propose { shares: shares(&[(0, 0, 1, 0, 0), (1, 0, 1, 0, 0), (2, 0, 1, 0, 0)]) },
    );
    t.ok(1, Action::Accept { id: 1 });
    t.ok(2, Action::Accept { id: 1 });
    t.hand(0, &[R, M]);
    t.hand(1, &[S, M]);
    let h2 = t.hand(2, &[R, M]);
    t.ok(0, Action::Launch { id: 1, order: vec![2, 0, 1] });
    assert_eq!(t.run().floor, 2);
    assert_eq!(t.refused(0, Action::Pass { to: None }), "not_your_turn");
    t.play(2, h2[0]);
    t.pass(2);
    assert_eq!(t.run().floor, 0);
    // D14.3: the Mission Leader may hand the floor to anyone still playing.
    t.ok(0, Action::Pass { to: Some(1) });
    assert_eq!(t.run().floor, 1);
}

// ---- D7.9 Crew --------------------------------------------------------------------------------

#[test]
fn d7_6_1_crew_played_as_counts_as_both() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::RuckDunmore), M]);
    t.solo("Liner Rescue", &[2]); // S2 C1
    t.play_how(0, h[0], How { alt: true, ..How::default() });
    let r = t.run();
    assert_eq!((r.count[Req::Shield.idx()], r.count[Req::Crew.idx()]), (1, 1));
    assert_eq!(t.work(0).blocks, 1);
}

#[test]
fn orla_fenn_and_ines_marlow() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::OrlaFenn), crew_face(Crew::InesMarlow)]);
    t.stack(0, &[M, M, M]);
    t.solo("Stim Drop", &[0]); // R1 T2
    t.play(0, h[0]);
    assert_eq!(t.work(0).actions, 3);
    assert_eq!(t.left()[Req::Reactor.idx()], 0, "Orla: Reactor 1 less");
    t.play(0, h[1]);
    assert_eq!(t.left()[Req::Thruster.idx()], 1, "Ines: Thruster 1 less");
    assert_eq!(t.g.hand(0).len(), 3, "Ines: +3 Cards");
}

#[test]
fn d7_8_2_reductions_on_any_requirement() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::DaceFerrow), crew_face(Crew::MiraSelk), R, M]);
    t.solo("Inner-World Duelist", &[0]); // D5
    t.play(0, h[2]);
    assert_eq!(t.refused(0, Action::Play { card: h[0], how: How::default() }), "req");
    t.play_how(0, h[0], how_req(Req::Damage));
    t.play_how(0, h[1], how_req(Req::Damage));
    assert_eq!(t.left()[Req::Damage.idx()], 2);
}

#[test]
fn admiral_vos_adds_to_every_damage_card_played() {
    let mut t = T::new(3);
    let h = t.hand(0, &[R, R, crew_face(Crew::AdmiralVos), D1, D2, crew_face(Crew::SableQuint), M]);
    t.solo("Siege of Carrow", &[0, 0]); // D8
    t.play(0, h[0]);
    t.play(0, h[1]);
    t.play(0, h[3]);
    t.play(0, h[2]);
    t.play(0, h[4]);
    t.play(0, h[5]);
    // D7.9.2: 1 + 2 Damage cards, +1 each, plus Sable's 3 (played as Damage: no bonus).
    assert_eq!(t.run().damage(), 1 + 2 + 2 + 3);
}

#[test]
fn cobb_varga_plays_a_drawn_damage_card_as_five() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::CobbVarga), M]);
    t.stack(0, &[M, D1]);
    t.solo("Inner-World Duelist", &[0]);
    t.play(0, h[0]);
    let drawn: Vec<_> = t.g.hand(0).iter().copied().filter(|&c| c != h[1].card).collect();
    let d1 = drawn.iter().copied().find(|&c| t.face(c) == D1).expect("d1");
    assert_eq!(
        t.refused(0, Action::Pick { card: Some(t.shown(drawn[0])), how: How::default() }),
        "cobb"
    );
    t.ok(0, Action::Pick { card: Some(t.shown(d1)), how: How::default() });
    assert_eq!(t.run().damage(), 5);
    assert_eq!(t.left()[Req::Damage.idx()], 0);
}

#[test]
fn d14_4_a_false_none_forfeits() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::CobbVarga)]);
    t.stack(0, &[M, D1]);
    t.solo("Inner-World Duelist", &[0]);
    t.play(0, h[0]);
    // "Neither is a Damage card": a lie, shown when the hand is discarded.
    t.ok(0, Action::Pick { card: None, how: How::default() });
    assert_eq!(t.g.revoked, None, "not shown yet");
    t.pass(0);
    assert_eq!(t.g.revoked, Some(0));
    let o = t.g.outcome().expect("over");
    assert!(!o.winners.contains(&0));
    assert_eq!(o.standings.0.last().map(|p| p.seat), Some(0), "the liar ranks last");
}

#[test]
fn tamsin_rook_plays_one_of_three_free() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::TamsinRook), M]);
    t.stack(0, &[D1, R, M]);
    t.solo("Odd Reading", &[0]);
    t.play(0, h[0]);
    let peek = t.g.zones.cards(Zone::Peek(0)).to_vec();
    assert_eq!(peek.len(), 3);
    let r = t.shown(peek[1]);
    t.ok(0, Action::Pick { card: Some(r), how: How::default() });
    // One Action, less Tamsin's own play, plus her +1 and the free Reactor's +2.
    assert_eq!(t.work(0).actions, 3);
    assert_eq!(t.g.zones.len(Zone::Discard(0)), 2, "the rest discarded");
}

#[test]
fn lio_brand_searches_the_draw_pile() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::LioBrand), M]);
    t.stack(0, &[M, M, D3]);
    t.solo("Rival Crew", &[0]);
    t.play(0, h[0]);
    let d3 = t.g.zones.cards(Zone::Draw(0))[2];
    t.ok(0, Action::Pick { card: Some(t.shown(d3)), how: How::default() });
    assert_eq!(t.run().damage(), 3);
    assert_eq!(t.g.zones.len(Zone::Draw(0)), 2);
}

#[test]
fn relay_4_must_retrieve_when_it_can() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::Relay4)]);
    let sable = t.discard(0, &[crew_face(Crew::SableQuint)])[0];
    t.solo("Odd Reading", &[0]);
    assert_eq!(t.refused(0, Action::Play { card: h[0], how: How::default() }), "retrieve");
    t.play_how(0, h[0], How { crew: Some(sable), ..How::default() });
    assert!(t.g.hand(0).contains(&sable));
    assert_eq!(t.work(0).actions, 1);
}

#[test]
fn bastion_7_negates_a_die_for_damage() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::Bastion7), M]);
    t.solo("Rival Crew", &[2]);
    t.play_how(0, h[0], How { die: Some(0), ..How::default() });
    assert_eq!(t.work(0).hazard(), 0);
    assert_eq!(t.run().damage(), 2);
}

#[test]
fn hob_darrow_and_tess_hallam_negate_hazard() {
    let mut t = T::new(3);
    let h = t.hand(0, &[R, crew_face(Crew::HobDarrow), crew_face(Crew::TessHallam)]);
    t.stack(0, &[M]);
    t.solo("Siege of Carrow", &[2, 2]);
    t.play(0, h[0]);
    t.play(0, h[1]);
    assert_eq!(t.work(0).hazard(), 3);
    assert_eq!(t.g.hand(0).len(), 2, "Hob: +1 Card");
    t.play(0, h[2]);
    assert_eq!(t.work(0).hazard(), 1);
}

#[test]
fn jax_tallow_trashes_the_top_of_the_draw_pile() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::JaxTallow), M]);
    t.stack(0, &[S, M]);
    let supply = t.g.zones.len(Zone::Supply(Kind::Shield));
    t.solo("Inner-World Duelist", &[0]);
    t.play(0, h[0]);
    assert_eq!(t.run().damage(), 4);
    assert_eq!(t.g.zones.len(Zone::Supply(Kind::Shield)), supply + 1, "D3.6 back to the supply");
    assert_eq!(t.g.players[0].kinds[Kind::Shield.idx()], 0);
}

#[test]
fn nim_halvard_trades_a_card_for_a_reactor() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::NimHalvard), M, M]);
    t.solo("Odd Reading", &[0]);
    assert_eq!(t.refused(0, Action::Play { card: h[0], how: How::default() }), "trash");
    t.play_how(0, h[0], How { trash: Some(h[1]), ..How::default() });
    assert_eq!(t.g.players[0].kinds[Kind::Miss.idx()], 1);
    assert_eq!(t.g.players[0].kinds[Kind::Reactor.idx()], 1);
    assert_eq!(t.g.zones.len(Zone::Discard(0)), 1);
}

#[test]
fn pell_ostrin_may_trash_after_drawing() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::PellOstrin)]);
    t.stack(0, &[M, R]);
    t.solo("Odd Reading", &[0]);
    t.play(0, h[0]);
    let miss = t.g.hand(0).iter().copied().find(|&c| t.face(c) == M).expect("miss");
    t.ok(0, Action::Trash { card: Some(t.shown(miss)) });
    assert_eq!(t.g.hand(0).len(), 1);
}

#[test]
fn wren_ashby_discards_and_draws() {
    let mut t = T::new(3);
    let h = t.hand(0, &[crew_face(Crew::WrenAshby), M, M]);
    t.stack(0, &[R, S]);
    t.solo("Odd Reading", &[0]);
    t.play_how(0, h[0], How { cards: vec![h[1], h[2]], ..How::default() });
    let faces: Vec<u16> = t.g.hand(0).iter().map(|&c| t.face(c)).collect();
    assert_eq!(faces, vec![R, S]);
}

// ---- D7.10 Ship Parts ----------------------------------------------------------------------------

#[test]
fn echo_plate_and_loader_cell_make_firsts_free() {
    let mut t = T::new(3);
    t.install(0, Mod::EchoPlate);
    t.install(0, Mod::LoaderCell);
    let h = t.hand(0, &[S, D1, S, M]);
    t.solo("Rival Crew", &[0]);
    t.play(0, h[0]);
    t.play(0, h[1]);
    assert_eq!(t.work(0).actions, 1, "both free");
    t.play(0, h[2]);
    assert_eq!(t.work(0).actions, 0, "the second Shield costs");
}

#[test]
fn double_ward_iron_prow_and_kick_core() {
    let mut t = T::new(3);
    t.install(0, Mod::DoubleWard);
    t.install(0, Mod::IronProw);
    t.install(0, Mod::KickCore);
    let h = t.hand(0, &[R, S, S, M]);
    t.solo("Lifeboats", &[2, 2]); // S3 D3
    t.play(0, h[0]);
    assert_eq!(t.work(0).actions, 3, "Kick Core: +1 on the first Reactor");
    t.play(0, h[1]);
    assert_eq!(t.run().count[Req::Shield.idx()], 2, "D7.10.4 two Shields");
    assert_eq!(t.work(0).blocks, 2);
    assert_eq!(t.left()[Req::Damage.idx()], 1, "Iron Prow: 2 less for the doubled Shield");
    t.play(0, h[2]);
    assert_eq!(t.left(), [0, 0, 0, 0, 0]);
}

#[test]
fn long_rail_spinner_gun_phase_cell_and_valves() {
    let mut t = T::new(3);
    t.install(0, Mod::LongRail);
    t.install(0, Mod::SpinnerGun);
    t.install(0, Mod::PhaseCell);
    t.install(0, Mod::BlueValve);
    let h = t.hand(0, &[R, R, S, M]);
    t.solo("Crack Wing", &[0, 0, 0]); // R4 S3 D8
    let need = cards::contract_def(contract_id("Crack Wing")).need;
    assert_eq!(t.left()[Req::Damage.idx()], u16::from(need[3]) - 3, "Long Rail and Spinner Gun");
    assert_eq!(t.left()[Req::Reactor.idx()], u16::from(need[0]) - 1, "Blue Valve");
    t.play(0, h[0]);
    t.play(0, h[1]);
    assert_eq!(
        t.left()[Req::Damage.idx()],
        u16::from(need[3]) - 4,
        "Phase Cell after two Reactors"
    );
    t.play(0, h[2]);
    assert_eq!(t.left()[Req::Damage.idx()], u16::from(need[3]) - 2, "Long Rail off with a Shield");
}

#[test]
fn jump_cell_draws_on_the_first_real_damage_card() {
    let mut t = T::new(3);
    t.install(0, Mod::JumpCell);
    let h = t.hand(0, &[R, crew_face(Crew::SableQuint), D1, M]);
    t.stack(0, &[M, M]);
    t.solo("Siege of Carrow", &[0, 0]);
    t.play(0, h[0]);
    t.play(0, h[1]);
    assert_eq!(t.g.hand(0).len(), 2, "a crew played as Damage doesn't trigger it");
    t.play(0, h[2]);
    assert_eq!(t.g.hand(0).len(), 3);
}

#[test]
fn shade_battery_twin_turrets_and_hive_rack() {
    let mut t = T::new(3);
    t.install(0, Mod::ShadeBattery);
    t.install(0, Mod::TwinTurrets);
    t.install(0, Mod::HiveRack);
    let h = t.hand(0, &[D1, D2, D1, D1, D1, M]);
    t.solo("Siege of Carrow", &[0, 0]);
    t.ok(0, Action::Use { ability: Ability::HiveRack { card: h[4] } });
    assert_eq!(t.work(0).actions, 3);
    t.ok(0, Action::Use { ability: Ability::ShadeBattery { cards: vec![h[0], h[1]] } });
    t.ok(0, Action::Use { ability: Ability::TwinTurrets { cards: vec![h[2], h[3]] } });
    assert_eq!(t.run().damage(), 9);
    assert_eq!(t.work(0).damage_cards, 0, "D7.10.5 not Damage cards");
}

#[test]
fn overcharge_cell_and_quantum_ram() {
    let mut t = T::new(3);
    t.install(0, Mod::OverchargeCell);
    t.install(0, Mod::QuantumRam);
    let h = t.hand(0, &[R, D1, D1, D1, M]);
    t.solo("Siege of Carrow", &[0, 0]);
    t.play(0, h[0]);
    t.ok(0, Action::Use { ability: Ability::Overcharge { card: h[1] } });
    assert_eq!(t.g.players[0].kinds[Kind::Miss.idx()], 2, "a Miss added");
    t.play_how(0, h[2], How { ram: true, ..How::default() });
    assert_eq!(
        t.refused(0, Action::Play { card: h[3], how: How { ram: true, ..How::default() } }),
        "ram"
    );
    assert_eq!(t.run().damage(), 6);
}

#[test]
fn slug_driver_and_graft_hull_trash() {
    let mut t = T::new(3);
    t.install(0, Mod::SlugDriver);
    t.install(0, Mod::GraftHull);
    let h = t.hand(0, &[D1, M, M]);
    t.solo("Rival Crew", &[2]);
    t.ok(0, Action::Use { ability: Ability::SlugDriver { card: h[0] } });
    assert_eq!(t.left()[Req::Damage.idx()], 0);
    t.ok(0, Action::Use { ability: Ability::GraftHull { card: h[1] } });
    assert_eq!(t.work(0).hazard(), 1);
    assert_eq!(t.refused(0, Action::Use { ability: Ability::GraftHull { card: h[2] } }), "once");
}

#[test]
fn patch_wall_and_twin_press_play_as() {
    let mut t = T::new(3);
    t.install(0, Mod::PatchWall);
    t.install(0, Mod::TwinPress);
    let h = t.hand(0, &[R, M, M, T_, T_, M]);
    t.solo("Lifeboats", &[0, 0]);
    t.play(0, h[0]);
    t.ok(0, Action::Use { ability: Ability::PatchWall { cards: vec![h[1], h[2]] } });
    t.ok(
        0,
        Action::Use {
            ability: Ability::TwinPress {
                cards: vec![h[3], h[4]],
                kind: Kind::Shield,
                how: How::default(),
            },
        },
    );
    assert_eq!(t.run().count[Req::Shield.idx()], 2);
    assert_eq!(t.work(0).shields, 2, "D7.10.6 they count as Shields played");
}

#[test]
fn mirror_bay_replays_a_crew_card() {
    let mut t = T::new(3);
    t.install(0, Mod::MirrorBay);
    let h = t.hand(0, &[R, crew_face(Crew::DaceFerrow), M]);
    t.solo("Siege of Carrow", &[0, 0]);
    t.play(0, h[0]);
    t.play_how(0, h[1], how_req(Req::Damage));
    t.ok(
        0,
        Action::Use { ability: Ability::MirrorBay { card: h[1].card, how: how_req(Req::Damage) } },
    );
    assert_eq!(t.left()[Req::Damage.idx()], 4);
    assert_eq!(t.run().count[Req::Crew.idx()], 2, "D7.8.3 counts twice");
}

#[test]
fn start_of_contract_ship_parts() {
    let mut t = T::new(3);
    t.install(0, Mod::SpareBridge);
    t.install(0, Mod::StormLens);
    t.install(0, Mod::LeadVanes);
    t.install(1, Mod::PulseFeed);
    t.install(1, Mod::TowFins);
    t.install(1, Mod::DrainCoil);
    t.hand(0, &[]);
    t.stack(0, &[M, M, M, M]);
    t.hand(1, &[]);
    t.stack(1, &[M, M]);
    t.contract(0, "Rival Crew");
    t.ok(0, Action::Negotiate { slot: 0 });
    t.ok(0, Action::Propose { shares: shares(&[(0, 1, 2, 0, 1), (1, 0, 1, 0, 0)]) });
    t.ok(1, Action::Accept { id: 1 });
    t.dice.push_back(die(2));
    t.ok(0, Action::Launch { id: 1, order: vec![0, 1] });
    // Mission Leader: 1 + Spare Bridge + Pulse Feed; Storm Lens (1 die) + Lead Vanes + Tow Fins.
    assert_eq!(t.work(0).actions, 3);
    assert_eq!(t.g.hand(0).len(), 3);
    // Ally: 1 + Drain Coil (one ally).
    assert_eq!(t.work(1).actions, 2);
    assert_eq!(t.g.hand(1).len(), 0);
}

#[test]
fn shroud_field_rolls_one_fewer() {
    let mut t = T::new(3);
    t.install(0, Mod::ShroudField);
    t.hand(0, &[M]);
    t.contract(0, "Siege of Carrow");
    t.dice.push_back(die(2));
    t.ok(0, Action::Solo { slot: 0 });
    assert_eq!(t.phase(), "execute");
    t.ok(0, Action::Ready { fewer: true, claims: vec![] });
    assert_eq!(t.work(0).dice.len(), 1, "D7.10.7");
}

#[test]
fn d7_10_1_no_x_in_hand_is_a_promise() {
    let mut t = T::new(3);
    t.install(0, Mod::SpongeCoil);
    t.hand(0, &[S]);
    t.stack(0, &[M]);
    t.contract(0, "Core Breach");
    t.ok(0, Action::Solo { slot: 0 });
    t.ok(0, Action::Ready { fewer: false, claims: vec![Mod::SpongeCoil] });
    assert_eq!(t.g.hand(0).len(), 2, "+1 Card");
    t.pass(0);
    assert_eq!(t.g.revoked, None, "true: no Reactor in that hand");

    let mut t = T::new(3);
    t.install(0, Mod::SpongeCoil);
    t.hand(0, &[R]);
    t.contract(0, "Core Breach");
    t.ok(0, Action::Solo { slot: 0 });
    t.ok(0, Action::Ready { fewer: false, claims: vec![Mod::SpongeCoil] });
    t.pass(0);
    assert_eq!(t.g.revoked, Some(0), "D14.4 a lie forfeits");
    assert!(t.g.outcome().is_some());
}

#[test]
fn talon_mount_frees_a_damage_1_for_every_participant() {
    let mut t = T::new(3);
    t.install(1, Mod::TalonMount);
    t.contract(0, "Rival Crew");
    t.ok(0, Action::Negotiate { slot: 0 });
    t.ok(0, Action::Propose { shares: shares(&[(0, 1, 2, 0, 1), (1, 0, 1, 0, 0)]) });
    t.ok(1, Action::Accept { id: 1 });
    let h = t.hand(0, &[D1, D1]);
    t.dice.push_back(die(0));
    t.ok(0, Action::Launch { id: 1, order: vec![0, 1] });
    t.play(0, h[0]);
    assert_eq!(t.work(0).actions, 1, "free on the owner's contract");
    t.play(0, h[1]);
    assert_eq!(t.work(0).actions, 0, "one per participant");
}

#[test]
fn relay_stack_and_chaser() {
    let mut t = T::new(3);
    t.install(0, Mod::RelayStack);
    t.install(0, Mod::Chaser);
    t.contract(0, "Core Breach");
    t.ok(0, Action::Negotiate { slot: 0 });
    t.ok(0, Action::Propose { shares: shares(&[(0, 0, 2, 0, 0), (1, 0, 1, 0, 0)]) });
    t.ok(1, Action::Accept { id: 1 });
    let h = t.hand(0, &[M, M, M]);
    t.stack(0, &[R]);
    t.hand(1, &[]);
    t.stack(1, &[S, S]);
    t.ok(0, Action::Launch { id: 1, order: vec![1, 0] });
    // Seat 1 has nothing to play: the floor passes on by itself.
    assert_eq!(t.run().floor, 0);
    t.ok(0, Action::Use { ability: Ability::RelayStack { cards: vec![h[0], h[1]] } });
    assert_eq!(t.g.hand(1).len(), 2, "each ally draws that many");
    assert!(!t.work(1).passed, "D14.3 cards bring an ally back into play");
    t.ok(0, Action::Use { ability: Ability::Chaser { cards: vec![h[2]] } });
    assert_eq!(t.face(t.g.hand(0)[0]), R);
}

// ---- D8.2 Bonus cards, D9 Buying --------------------------------------------------------------

#[test]
fn d8_2_a_bonus_ship_part_installs_with_its_cards() {
    let mut t = T::new(3);
    let h = t.hand(0, &[R, R, D3, D2]);
    t.solo("Inner-World Duelist", &[0]); // D5, bonus 1
    t.play(0, h[0]);
    t.play(0, h[2]);
    t.play(0, h[3]);
    t.pass(0);
    assert_eq!(t.phase(), "rewards");
    t.ok(0, Action::BonusDeck { crew: false });
    let m = t.g.public_view(&t.pk).bonus.and_then(|b| b.1).expect("ship part drawn");
    t.ok(0, Action::BonusKeep { keep: true });
    assert_eq!(t.g.players[0].ship_parts, vec![m]);
    let adds = cards::ship_part_def(m).adds.len();
    assert_eq!(t.g.zones.len(Zone::Discard(0)), 4 + adds, "D9.2 its cards join the discard pile");
    assert_eq!(t.phase(), "buying");
}

#[test]
fn d8_2_a_bonus_crew_card_kept_or_put_under() {
    let mut t = T::new(3);
    let h = t.hand(0, &[R, R, D3, D2]);
    t.solo("Inner-World Duelist", &[0]);
    t.play(0, h[0]);
    t.play(0, h[2]);
    t.play(0, h[3]);
    t.pass(0);
    t.ok(0, Action::BonusDeck { crew: true });
    let deck = t.g.zones.len(Zone::CrewDeck);
    t.ok(0, Action::BonusKeep { keep: false });
    assert_eq!(t.g.zones.len(Zone::CrewDeck), deck + 1, "under the deck");
    assert!(t.g.players[0].crew.is_empty());
}

#[test]
fn d9_buying_and_a_fifth_ship_part() {
    let mut t = T::new(3);
    t.ok(0, Action::StayAtBase);
    let drop = t.g.zones.cards(Zone::Objectives(0))[3];
    t.ok(0, Action::KeepObjectives { drop });
    t.ok(0, Action::Done);
    for m in [Mod::WideRack, Mod::SpareBridge, Mod::Bulwark, Mod::EchoPlate] {
        t.install(0, m);
    }
    t.g.players[0].credits = 10;
    t.g.armory[0] = Some(ship_part_id(Mod::PairVanes));
    t.ok(0, Action::BuyShipPart { slot: 0 });
    assert_eq!(t.credits(0), 7);
    assert_eq!(t.phase(), "refit", "D9.3 a fifth ship part");
    assert_eq!(t.refused(0, Action::Remove { ship_part: 4 }), "socket");
    t.ok(0, Action::Remove { ship_part: 0 });
    let names: Vec<_> =
        t.g.players[0].ship_parts.iter().map(|&m| cards::ship_part_def(m).ability).collect();
    assert_eq!(names, vec![Mod::SpareBridge, Mod::Bulwark, Mod::EchoPlate, Mod::PairVanes]);
    assert!(t.g.met(0, Goal::Refit));
    assert!(t.g.armory[0].is_some(), "D9.1 replaced at once");
    // D9.5: one paid swap.
    t.ok(0, Action::SwapShipPart { slot: 1 });
    assert_eq!(t.refused(0, Action::SwapShipPart { slot: 2 }), "swapped");
    let crew = t.g.zones.cards(Zone::CrewRow)[0];
    let cost = u16::from(cards::crew_of_face(t.face(crew)).expect("crew").cost);
    let before = t.credits(0);
    t.ok(0, Action::BuyCrew { card: crew });
    assert_eq!(t.credits(0), before - cost);
    assert!(t.g.zones.contains(Zone::Discard(0), crew), "D9.4");
    assert_eq!(t.g.zones.len(Zone::CrewRow), 3);
}

#[test]
fn d3_3_wide_rack_draws_six() {
    let mut t = T::new(3);
    t.install(0, Mod::WideRack);
    t.ok(0, Action::StayAtBase);
    let drop = t.g.zones.cards(Zone::Objectives(0))[3];
    t.ok(0, Action::KeepObjectives { drop });
    t.ok(0, Action::Done);
    t.ok(0, Action::Done);
    assert_eq!(t.g.hand(0).len(), 6);
}

// ---- D10 Objectives, D11 The end ---------------------------------------------------------------

#[test]
fn d10_claims_at_the_end_of_the_turn() {
    let mut t = T::new(3);
    let rescuer = give_objective(&mut t, 0, Goal::LoneRescuer);
    let gun = give_objective(&mut t, 0, Goal::LoneGun);
    let h = t.hand(0, &[R, S, M]);
    t.solo("Core Breach", &[]); // a Rescue
    t.play(0, h[0]);
    t.play(0, h[1]);
    t.pass(0);
    t.ok(0, Action::Done);
    assert_eq!(t.phase(), "objectives");
    assert_eq!(t.refused(0, Action::Claim { cards: vec![gun] }), "not_met");
    t.ok(0, Action::Claim { cards: vec![rescuer] });
    assert_eq!(t.prestige(0), 1, "D10.1");
    assert_eq!(t.g.mission_leader, 1, "D3.2.4");
}

#[test]
fn d10_3_turncoat_fails_as_an_ally() {
    let mut t = T::new(3);
    t.contract(0, "Rival Crew");
    t.ok(0, Action::Negotiate { slot: 0 });
    t.ok(0, Action::Propose { shares: shares(&[(0, 1, 2, 0, 1), (1, 0, 1, 0, 0)]) });
    t.ok(1, Action::Accept { id: 1 });
    t.hand(0, &[]);
    t.hand(1, &[]);
    t.dice.push_back(die(0));
    t.ok(0, Action::Launch { id: 1, order: vec![0, 1] });
    assert!(t.g.met(1, Goal::Turncoat));
    assert!(!t.g.met(0, Goal::Turncoat), "the Mission Leader isn't an ally");
}

#[test]
fn d11_ten_prestige_then_net_worth() {
    let mut t = T::new(3);
    t.g.players[0].prestige = 10;
    t.g.players[1].prestige = 12;
    t.install(0, Mod::MirrorBay);
    t.ok(0, Action::StayAtBase);
    let drop = t.g.zones.cards(Zone::Objectives(0))[3];
    t.ok(0, Action::KeepObjectives { drop });
    t.ok(0, Action::Done);
    t.ok(0, Action::Done);
    let o = t.g.outcome().expect("D11.1 over at the end of the turn");
    assert_eq!(o.winners, vec![0], "D11.2 net worth decides");
}

#[test]
fn d14_12_a_finished_game_says_where_the_prestige_came_from() {
    let mut t = T::new(3);
    let tally = |t: &T| serde_json::to_value(view::public(&t.g)).expect("view")["tally"].clone();
    t.ok(0, Action::StayAtBase);
    let drop = t.g.zones.cards(Zone::Objectives(0))[3];
    t.ok(0, Action::KeepObjectives { drop });
    t.ok(0, Action::Done);
    t.g.players[1].prestige = 10;
    assert!(tally(&t).is_null(), "only once it is over");
    t.ok(0, Action::Done);
    assert!(t.g.outcome().is_some());
    let v = tally(&t);
    assert_eq!(v["turns"], serde_json::json!([[0, 10, 0]]));
    assert_eq!(v["from"][0], serde_json::json!({"contracts": 0, "objectives": 0, "hazard": 0}));
}

// ---- D12 Hired hands, D13 Solo ----------------------------------------------------------------

fn merc(t: &T, face: u16) -> Option<agora_core::CardRef> {
    t.g.zones.cards(Zone::MercRow).iter().copied().find(|&c| t.face(c) == face)
}

#[test]
fn d12_hired_hands_are_paid_from_the_mission_leaders_share() {
    let mut t = T::new(2);
    // Make the row known: two Shields and a crew card.
    let row = t.g.zones.cards(Zone::MercRow).to_vec();
    for c in row {
        t.g.zones.move_card(c, Zone::MercRow, Zone::MercDeck).expect("lift");
    }
    for f in [S, S, R] {
        let c =
            t.g.zones
                .cards(Zone::Supply(Kind::from_face(f).expect("k")))
                .first()
                .copied()
                .expect("supply");
        t.g.zones
            .move_card(c, Zone::Supply(Kind::from_face(f).expect("k")), Zone::MercRow)
            .expect("put");
        t.g.faces.insert(c.0, f);
    }
    let h = t.hand(0, &[R]);
    t.solo("Liner Rescue", &[0]); // S2 C1: 1 Prestige, 3 Credits
    let s1 = merc(&t, S).expect("shield");
    t.ok(0, Action::Hire { card: s1, how: How::default() });
    assert_eq!(t.work(0).blocks, 0, "D12.3 hired Shields don't block");
    assert_eq!(t.run().owe_credits, 1);
    let s2 = merc(&t, S).expect("shield");
    t.ok(0, Action::Hire { card: s2, how: How::default() });
    assert_eq!(t.run().owe_credits, 3, "D12.2 1, then 2");
    let r = merc(&t, R).expect("reactor");
    assert_eq!(
        t.refused(0, Action::Hire { card: r, how: How::default() }),
        "pay",
        "3 more is past the share"
    );
    t.play(0, h[0]);
    t.pass(0);
    assert_eq!(t.phase(), "buying");
    assert_eq!(t.credits(0), 2, "D14.6 a failed contract owes nothing");
}

#[test]
fn d13_solo_lasts_ten_rounds() {
    let mut t = T::new(1);
    for round in 1..=10u16 {
        assert_eq!(t.g.turn, round);
        t.ok(0, Action::StayAtBase);
        if let Phase::StayAtBase { keep: true, .. } = t.g.phase {
            let n = t.g.zones.len(Zone::Objectives(0));
            let drop = t.g.zones.cards(Zone::Objectives(0))[n - 1];
            t.ok(0, Action::KeepObjectives { drop });
        }
        t.ok(0, Action::Done);
        t.ok(0, Action::Done);
        if matches!(t.g.phase, Phase::Objectives { .. }) {
            t.ok(0, Action::Claim { cards: vec![] });
        }
    }
    let o = t.g.outcome().expect("D13.1 over after ten rounds");
    assert_eq!(o.score, Some(t.g.solo_score()));
    assert_eq!(t.g.solo_score(), 2 + 10, "D13.5 Credits counts");
}

#[test]
fn d13_4_solo_may_drop_the_four_dice_contracts() {
    let t = T::with(Config { no_big_contracts: true, ..Default::default() }, 1);
    let all = t.g.contracts.pool.iter().chain(t.g.board.iter().flatten());
    assert!(all.clone().all(|&j| cards::contract_def(j).dice < 4));
    assert_eq!(all.count(), 36);
}

#[test]
fn d13_5_a_legend_scores_250() {
    let mut t = T::new(1);
    t.g.players[0].prestige = 24;
    t.g.players[0].credits = 20;
    t.g.turn = 10;
    t.ok(0, Action::StayAtBase);
    if let Phase::StayAtBase { keep: true, .. } = t.g.phase {
        let n = t.g.zones.len(Zone::Objectives(0));
        let drop = t.g.zones.cards(Zone::Objectives(0))[n - 1];
        t.ok(0, Action::KeepObjectives { drop });
    }
    t.ok(0, Action::Done);
    t.ok(0, Action::Done);
    if matches!(t.g.phase, Phase::Objectives { .. }) {
        t.ok(0, Action::Claim { cards: vec![] });
    }
    assert!(t.g.outcome().is_some(), "D13.1 the tenth round ends it");
    assert!(t.g.solo_score() >= 250);
    assert!(t.g.achievements(0).contains(&"driftwake.legend"));
}
