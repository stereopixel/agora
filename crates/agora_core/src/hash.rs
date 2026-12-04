use serde::Serialize;

/// Hash of a game state, exchanged between peers to detect desyncs.
pub type StateHash = [u8; 32];

/// blake3 of the state's postcard encoding.
pub fn state_hash<T: Serialize>(state: &T) -> StateHash {
    // postcard only fails on types serde can't express (e.g. unsized maps), never on game states
    // built from the core types; an empty encoding would still hash deterministically.
    let bytes = postcard::to_allocvec(state).expect("game state encodes");
    *blake3::hash(&bytes).as_bytes()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn equal_states_hash_equal() {
        assert_eq!(state_hash(&(1u8, vec![2u16, 3])), state_hash(&(1u8, vec![2u16, 3])));
        assert_ne!(state_hash(&(1u8, vec![2u16, 3])), state_hash(&(1u8, vec![3u16, 2])));
    }
}
