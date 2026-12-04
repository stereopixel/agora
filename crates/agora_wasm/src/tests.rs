use super::*;
use game_hearts::Hearts;

#[test]
fn build_info_round_trips() {
    let info = build_info::<Hearts>("1.2.3");
    assert_eq!(info.protocol, PROTOCOL_VERSION);
    assert!(info.engine.ends_with("+hearts@1.2.3"), "{}", info.engine);
}

const SETUP: &str =
    r#"{"room":"00112233445566778899aabbccddeeff","seats":4,"config":{"targetScore":100}}"#;

fn runners() -> Vec<Runner<Hearts>> {
    (0..4u8).map(|s| Runner::new(SETUP, s, &[s + 1; 32], &[s + 9; 32]).expect("setup")).collect()
}

#[test]
fn frames_round_trip() {
    let mut r = runners();
    let polled = r[0].poll();
    let msgs = unframe(&polled);
    assert_eq!(msgs.len(), 1, "the join");
    assert_eq!(frames(&msgs), polled);
    assert!(unframe(&polled[..polled.len() - 1]).is_empty(), "a truncated frame is dropped");
}

#[test]
fn four_runners_deal_hearts_through_bytes_and_json() {
    let mut r = runners();
    let mut log: Vec<Vec<u8>> = Vec::new();
    for _ in 0..50 {
        let mut fresh = Vec::new();
        for x in r.iter_mut() {
            fresh.extend(unframe(&x.poll()).into_iter().map(|m| m.to_bytes()));
        }
        if fresh.is_empty() {
            break;
        }
        for m in fresh {
            assert_eq!(r[0].check(&m), None);
            for x in r.iter_mut() {
                let res: Value = serde_json::from_str(&x.receive(&m)).expect("json");
                assert_eq!(res["status"], "accepted", "{res}");
            }
            log.push(m);
        }
    }
    let snap: Value = serde_json::from_str(&r[0].snapshot()).expect("json");
    assert_eq!(snap["public"]["phase"], "passing", "{snap}");
    assert_eq!(snap["private"]["hand"].as_array().map(Vec::len), Some(13));
    assert!(snap["private"]["hand"][0]["face"]["rank"].is_number(), "own cards are readable");
    assert_eq!(snap["fingerprints"][3].as_str().map(str::len), Some(9));
    let legal = snap["legal"].as_array().expect("legal");
    assert!(!legal.is_empty(), "seat 0 can pass");

    // A resumed seat gets back to the same place from its seed and the log.
    let mut back = Runner::<Hearts>::new(SETUP, 2, &[3; 32], &[77; 32]).expect("setup");
    for m in &log {
        back.receive(m);
    }
    assert!(back.poll().is_empty(), "owes nothing it already sent");
    assert_eq!(back.snapshot(), r[2].snapshot());

    // Rule errors come back as JSON.
    let err = r[0].act(r#"{"type":"play","card":0}"#).expect_err("not now");
    assert_eq!(err.code, "wrong_phase", "playing during the pass");
    assert!(r[0].act("nonsense").is_err_and(|e| e.code == "action"));
}

#[test]
fn notes_are_signed_by_the_seat_and_bound_to_it() {
    let mut rs = runners();
    let joins: Vec<Vec<u8>> = rs.iter_mut().map(|r| unframe(&r.poll())[0].to_bytes()).collect();
    for r in rs.iter_mut() {
        for j in &joins {
            r.receive(j);
        }
    }
    let sig = rs[1].sign_note(b"hello");
    assert!(rs[0].verify_note(1, b"hello", &sig));
    assert!(!rs[0].verify_note(2, b"hello", &sig), "another seat's key");
    assert!(!rs[0].verify_note(1, b"hellO", &sig), "a tampered note");
    assert!(!rs[0].verify_note(1, b"hello", &sig[..10]), "a short signature");
}

#[test]
fn digest_with_predicts_the_digest_after_receiving() {
    let mut rs = runners();
    let joins: Vec<Vec<u8>> = rs.iter_mut().map(|r| unframe(&r.poll())[0].to_bytes()).collect();
    let mut framed = Vec::new();
    for j in &joins {
        framed.extend_from_slice(&(j.len() as u32).to_le_bytes());
        framed.extend_from_slice(j);
    }
    let predicted = rs[0].digest_with(&framed);
    for j in &joins {
        rs[0].receive(j);
    }
    assert_eq!(Some(predicted), rs[0].digest_at(4));
}
