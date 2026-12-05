//! The base game's tiles as data: 24 layouts and how many copies of each are in the box (R2.4).
//! Layout 0 is the start tile's; one of its copies starts on the board.
//!
//! Taken from the MIT-licensed `mmann78/TTSCarcassonne` base-set data: its town, road and field
//! connections and which fields touch a town (one off-by-one in its field-and-town list on the
//! three `town-corner-road` tiles is corrected to the geometry). Shape counts match the SCAR v6.4
//! reference. The banner count follows Wikicarpedia's 3rd-edition list (10, ruling O1).
//!
//! Sides are N, E, S, W, clockwise from the top. A town or road mask has bit `d` set for side `d`;
//! each entry of `towns` or `roads` is one segment. A one-side road ends in the tile: at a village,
//! a town or a priory. A field's `slots` has bit `side * 3 + third` set for each third of an edge
//! it reaches, thirds running clockwise (a road takes the middle third of its side); `towns` has
//! bit `i` set if the field touches town segment `i` (R13.4).

use crate::Kind::{Meadow, Road, Town};
use crate::{Field, Tile};

/// The start tile's layout (R1.3).
pub const START: u8 = 0;

pub const LAYOUTS: [Tile; 24] = [
    // 0
    Tile {
        id: "town-road-across",
        copies: 4,
        sides: [Town, Road, Meadow, Road],
        towns: &[0x1],
        roads: &[0xa],
        fields: &[Field { slots: 0x808, towns: 1 }, Field { slots: 0x3e0, towns: 0 }],
        priory: false,
        banner: false,
    },
    // 1
    Tile {
        id: "town-corner",
        copies: 3,
        sides: [Town, Meadow, Meadow, Town],
        towns: &[0x9],
        roads: &[],
        fields: &[Field { slots: 0x1f8, towns: 1 }],
        priory: false,
        banner: false,
    },
    // 2
    Tile {
        id: "town-through-banner",
        copies: 2,
        sides: [Meadow, Town, Meadow, Town],
        towns: &[0xa],
        roads: &[],
        fields: &[Field { slots: 0x007, towns: 1 }, Field { slots: 0x1c0, towns: 1 }],
        priory: false,
        banner: true,
    },
    // 3
    Tile {
        id: "town-cap",
        copies: 5,
        sides: [Meadow, Meadow, Town, Meadow],
        towns: &[0x4],
        roads: &[],
        fields: &[Field { slots: 0xe3f, towns: 1 }],
        priory: false,
        banner: false,
    },
    // 4
    Tile {
        id: "village-three",
        copies: 4,
        sides: [Meadow, Road, Road, Road],
        towns: &[],
        roads: &[0x2, 0x4, 0x8],
        fields: &[
            Field { slots: 0x80f, towns: 0 },
            Field { slots: 0x060, towns: 0 },
            Field { slots: 0x300, towns: 0 },
        ],
        priory: false,
        banner: false,
    },
    // 5
    Tile {
        id: "town-cap-bend-west",
        copies: 3,
        sides: [Road, Town, Meadow, Road],
        towns: &[0x2],
        roads: &[0x9],
        fields: &[Field { slots: 0x801, towns: 0 }, Field { slots: 0x3c4, towns: 1 }],
        priory: false,
        banner: false,
    },
    // 6
    Tile {
        id: "town-village",
        copies: 3,
        sides: [Town, Road, Road, Road],
        towns: &[0x1],
        roads: &[0x2, 0x4, 0x8],
        fields: &[
            Field { slots: 0x808, towns: 1 },
            Field { slots: 0x060, towns: 0 },
            Field { slots: 0x300, towns: 0 },
        ],
        priory: false,
        banner: false,
    },
    // 7
    Tile {
        id: "two-towns-opposite",
        copies: 3,
        sides: [Meadow, Town, Meadow, Town],
        towns: &[0x2, 0x8],
        roads: &[],
        fields: &[Field { slots: 0x1c7, towns: 3 }],
        priory: false,
        banner: false,
    },
    // 8
    Tile {
        id: "town-corner-banner",
        copies: 2,
        sides: [Town, Town, Meadow, Meadow],
        towns: &[0x3],
        roads: &[],
        fields: &[Field { slots: 0xfc0, towns: 1 }],
        priory: false,
        banner: true,
    },
    // 9
    Tile {
        id: "town-corner-road-banner",
        copies: 2,
        sides: [Town, Road, Road, Town],
        towns: &[0x9],
        roads: &[0x6],
        fields: &[Field { slots: 0x108, towns: 1 }, Field { slots: 0x060, towns: 0 }],
        priory: false,
        banner: true,
    },
    // 10
    Tile {
        id: "priory",
        copies: 4,
        sides: [Meadow, Meadow, Meadow, Meadow],
        towns: &[],
        roads: &[],
        fields: &[Field { slots: 0xfff, towns: 0 }],
        priory: true,
        banner: false,
    },
    // 11
    Tile {
        id: "road-straight",
        copies: 8,
        sides: [Meadow, Road, Meadow, Road],
        towns: &[],
        roads: &[0xa],
        fields: &[Field { slots: 0x80f, towns: 0 }, Field { slots: 0x3e0, towns: 0 }],
        priory: false,
        banner: false,
    },
    // 12
    Tile {
        id: "road-bend",
        copies: 9,
        sides: [Meadow, Road, Road, Meadow],
        towns: &[],
        roads: &[0x6],
        fields: &[Field { slots: 0xf0f, towns: 0 }, Field { slots: 0x060, towns: 0 }],
        priory: false,
        banner: false,
    },
    // 13
    Tile {
        id: "town-three-banner",
        copies: 1,
        sides: [Town, Town, Town, Meadow],
        towns: &[0x7],
        roads: &[],
        fields: &[Field { slots: 0xe00, towns: 1 }],
        priory: false,
        banner: true,
    },
    // 14
    Tile {
        id: "two-towns-corner",
        copies: 2,
        sides: [Meadow, Meadow, Town, Town],
        towns: &[0x4, 0x8],
        roads: &[],
        fields: &[Field { slots: 0x03f, towns: 3 }],
        priory: false,
        banner: false,
    },
    // 15
    Tile {
        id: "priory-road",
        copies: 2,
        sides: [Meadow, Road, Meadow, Meadow],
        towns: &[],
        roads: &[0x2],
        fields: &[Field { slots: 0xfef, towns: 0 }],
        priory: true,
        banner: false,
    },
    // 16
    Tile {
        id: "town-corner-road",
        copies: 3,
        sides: [Road, Town, Town, Road],
        towns: &[0x6],
        roads: &[0x9],
        fields: &[Field { slots: 0x801, towns: 0 }, Field { slots: 0x204, towns: 1 }],
        priory: false,
        banner: false,
    },
    // 17
    Tile {
        id: "town-three",
        copies: 3,
        sides: [Meadow, Town, Town, Town],
        towns: &[0xe],
        roads: &[],
        fields: &[Field { slots: 0x007, towns: 1 }],
        priory: false,
        banner: false,
    },
    // 18
    Tile {
        id: "town-three-road",
        copies: 1,
        sides: [Town, Town, Town, Road],
        towns: &[0x7],
        roads: &[0x8],
        fields: &[Field { slots: 0x200, towns: 1 }, Field { slots: 0x800, towns: 1 }],
        priory: false,
        banner: false,
    },
    // 19
    Tile {
        id: "town-cap-bend-east",
        copies: 3,
        sides: [Meadow, Town, Road, Road],
        towns: &[0x2],
        roads: &[0xc],
        fields: &[Field { slots: 0x847, towns: 1 }, Field { slots: 0x300, towns: 0 }],
        priory: false,
        banner: false,
    },
    // 20
    Tile {
        id: "town-three-road-banner",
        copies: 2,
        sides: [Town, Road, Town, Town],
        towns: &[0xd],
        roads: &[0x2],
        fields: &[Field { slots: 0x008, towns: 1 }, Field { slots: 0x020, towns: 1 }],
        priory: false,
        banner: true,
    },
    // 21
    Tile {
        id: "town-four-banner",
        copies: 1,
        sides: [Town, Town, Town, Town],
        towns: &[0xf],
        roads: &[],
        fields: &[],
        priory: false,
        banner: true,
    },
    // 22
    Tile {
        id: "village-four",
        copies: 1,
        sides: [Road, Road, Road, Road],
        towns: &[],
        roads: &[0x1, 0x2, 0x4, 0x8],
        fields: &[
            Field { slots: 0x801, towns: 0 },
            Field { slots: 0x00c, towns: 0 },
            Field { slots: 0x060, towns: 0 },
            Field { slots: 0x300, towns: 0 },
        ],
        priory: false,
        banner: false,
    },
    // 23
    Tile {
        id: "town-through",
        copies: 1,
        sides: [Meadow, Town, Meadow, Town],
        towns: &[0xa],
        roads: &[],
        fields: &[Field { slots: 0x007, towns: 1 }, Field { slots: 0x1c0, towns: 1 }],
        priory: false,
        banner: false,
    },
];
