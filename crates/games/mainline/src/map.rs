//! The map: cities, routes and tickets (`RULES.md`, "The data"). Where things are drawn is the web's
//! business (`web/src/lib/games/mainline/layout.json`); what connects to what is here.

use crate::rules::Colour::{self, *};
use serde::Serialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct Route {
    pub a: u8,
    pub b: u8,
    pub len: u8,
    /// `None`: grey, any one colour.
    pub colour: Option<Colour>,
    pub tunnel: bool,
    /// Locomotive spaces (L6).
    pub ferry: u8,
    /// The other half of a double route (L5.4).
    pub twin: Option<u8>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub struct Ticket {
    pub a: u8,
    pub b: u8,
    pub points: u8,
}

const fn r(a: u8, b: u8, len: u8, colour: Option<Colour>) -> Route {
    Route { a, b, len, colour, tunnel: false, ferry: 0, twin: None }
}

const fn tunnel(a: u8, b: u8, len: u8, colour: Option<Colour>) -> Route {
    Route { tunnel: true, ..r(a, b, len, colour) }
}

const fn ferry(a: u8, b: u8, len: u8, ferry: u8) -> Route {
    Route { ferry, ..r(a, b, len, None) }
}

const fn twin(route: Route, twin: u8) -> Route {
    Route { twin: Some(twin), ..route }
}

const fn t(a: u8, b: u8, points: u8) -> Ticket {
    Ticket { a, b, points }
}

pub const CITIES: [&str; 47] = [
    "Edinburgh",
    "London",
    "Amsterdam",
    "Bruxelles",
    "Dieppe",
    "Brest",
    "Paris",
    "Essen",
    "Frankfurt",
    "København",
    "Stockholm",
    "Berlin",
    "Danzig",
    "Riga",
    "Petrograd",
    "Wilno",
    "Warszawa",
    "Smolensk",
    "Moskva",
    "Kyïv",
    "Kharkov",
    "Rostov",
    "Wien",
    "Budapest",
    "München",
    "Zürich",
    "Venezia",
    "Zágráb",
    "Sarajevo",
    "Sofia",
    "București",
    "Sevastopol",
    "Sochi",
    "Erzurum",
    "Angora",
    "Constantinople",
    "Smyrna",
    "Athína",
    "Brindisi",
    "Palermo",
    "Roma",
    "Marseille",
    "Pamplona",
    "Barcelona",
    "Madrid",
    "Lisboa",
    "Cádiz",
];

pub const ROUTES: [Route; 101] = [
    twin(r(0, 1, 4, Some(Orange)), 1),        // 0 Edinburgh–London
    twin(r(0, 1, 4, Some(Black)), 0),         // 1 Edinburgh–London
    twin(ferry(1, 4, 2, 1), 3),               // 2 London–Dieppe
    twin(ferry(1, 4, 2, 1), 2),               // 3 London–Dieppe
    ferry(1, 2, 2, 2),                        // 4 London–Amsterdam
    r(5, 4, 2, Some(Orange)),                 // 5 Brest–Dieppe
    r(5, 6, 3, Some(Black)),                  // 6 Brest–Paris
    r(5, 42, 4, Some(Purple)),                // 7 Brest–Pamplona
    r(4, 6, 1, Some(Purple)),                 // 8 Dieppe–Paris
    r(4, 3, 2, Some(Green)),                  // 9 Dieppe–Bruxelles
    twin(r(3, 6, 2, Some(Red)), 11),          // 10 Bruxelles–Paris
    twin(r(3, 6, 2, Some(Yellow)), 10),       // 11 Bruxelles–Paris
    r(2, 3, 1, Some(Black)),                  // 12 Amsterdam–Bruxelles
    r(2, 7, 3, Some(Yellow)),                 // 13 Amsterdam–Essen
    r(2, 8, 2, Some(White)),                  // 14 Amsterdam–Frankfurt
    r(3, 8, 2, Some(Blue)),                   // 15 Bruxelles–Frankfurt
    r(7, 8, 2, Some(Green)),                  // 16 Essen–Frankfurt
    twin(r(6, 8, 3, Some(White)), 18),        // 17 Paris–Frankfurt
    twin(r(6, 8, 3, Some(Orange)), 17),       // 18 Paris–Frankfurt
    twin(r(6, 42, 4, Some(Green)), 20),       // 19 Paris–Pamplona
    twin(r(6, 42, 4, Some(Blue)), 19),        // 20 Paris–Pamplona
    r(6, 41, 4, None),                        // 21 Paris–Marseille
    tunnel(6, 25, 3, None),                   // 22 Paris–Zürich
    r(42, 41, 4, Some(Red)),                  // 23 Pamplona–Marseille
    twin(tunnel(44, 42, 3, Some(Black)), 25), // 24 Madrid–Pamplona
    twin(tunnel(44, 42, 3, Some(White)), 24), // 25 Madrid–Pamplona
    tunnel(42, 43, 2, None),                  // 26 Pamplona–Barcelona
    r(44, 43, 2, Some(Yellow)),               // 27 Madrid–Barcelona
    r(45, 44, 3, Some(Purple)),               // 28 Lisboa–Madrid
    r(45, 46, 2, Some(Blue)),                 // 29 Lisboa–Cádiz
    r(44, 46, 3, Some(Orange)),               // 30 Madrid–Cádiz
    r(43, 41, 4, None),                       // 31 Barcelona–Marseille
    r(7, 11, 2, Some(Blue)),                  // 32 Essen–Berlin
    twin(ferry(7, 9, 3, 1), 34),              // 33 Essen–København
    twin(ferry(7, 9, 3, 1), 33),              // 34 Essen–København
    twin(r(9, 10, 3, Some(Yellow)), 36),      // 35 København–Stockholm
    twin(r(9, 10, 3, Some(White)), 35),       // 36 København–Stockholm
    tunnel(10, 14, 8, None),                  // 37 Stockholm–Petrograd
    twin(r(8, 11, 3, Some(Black)), 39),       // 38 Frankfurt–Berlin
    twin(r(8, 11, 3, Some(Red)), 38),         // 39 Frankfurt–Berlin
    r(8, 24, 2, Some(Purple)),                // 40 Frankfurt–München
    r(11, 12, 4, None),                       // 41 Berlin–Danzig
    twin(r(11, 16, 4, Some(Purple)), 43),     // 42 Berlin–Warszawa
    twin(r(11, 16, 4, Some(Yellow)), 42),     // 43 Berlin–Warszawa
    r(11, 22, 3, Some(Green)),                // 44 Berlin–Wien
    r(12, 13, 3, Some(Black)),                // 45 Danzig–Riga
    r(12, 16, 2, None),                       // 46 Danzig–Warszawa
    r(13, 14, 4, None),                       // 47 Riga–Petrograd
    r(13, 15, 4, Some(Green)),                // 48 Riga–Wilno
    r(16, 15, 3, Some(Red)),                  // 49 Warszawa–Wilno
    r(16, 22, 4, Some(Blue)),                 // 50 Warszawa–Wien
    r(16, 19, 4, None),                       // 51 Warszawa–Kyïv
    r(15, 14, 4, Some(Blue)),                 // 52 Wilno–Petrograd
    r(15, 17, 3, Some(Yellow)),               // 53 Wilno–Smolensk
    r(15, 19, 2, None),                       // 54 Wilno–Kyïv
    r(17, 18, 2, Some(Orange)),               // 55 Smolensk–Moskva
    r(17, 19, 3, Some(Red)),                  // 56 Smolensk–Kyïv
    r(14, 18, 4, Some(White)),                // 57 Petrograd–Moskva
    r(18, 20, 4, None),                       // 58 Moskva–Kharkov
    r(19, 20, 4, None),                       // 59 Kyïv–Kharkov
    r(20, 21, 2, Some(Green)),                // 60 Kharkov–Rostov
    r(21, 32, 2, None),                       // 61 Rostov–Sochi
    r(21, 31, 4, None),                       // 62 Rostov–Sevastopol
    ferry(31, 32, 2, 1),                      // 63 Sevastopol–Sochi
    ferry(31, 33, 4, 2),                      // 64 Sevastopol–Erzurum
    ferry(31, 35, 4, 2),                      // 65 Sevastopol–Constantinople
    r(31, 30, 4, Some(White)),                // 66 Sevastopol–București
    tunnel(32, 33, 3, Some(Red)),             // 67 Sochi–Erzurum
    r(33, 34, 3, Some(Black)),                // 68 Erzurum–Angora
    tunnel(34, 35, 2, None),                  // 69 Angora–Constantinople
    tunnel(34, 36, 3, Some(Orange)),          // 70 Angora–Smyrna
    tunnel(36, 35, 2, None),                  // 71 Smyrna–Constantinople
    ferry(36, 37, 2, 1),                      // 72 Smyrna–Athína
    ferry(36, 39, 6, 2),                      // 73 Smyrna–Palermo
    r(19, 30, 4, None),                       // 74 Kyïv–București
    tunnel(19, 23, 6, None),                  // 75 Kyïv–Budapest
    tunnel(23, 30, 4, None),                  // 76 Budapest–București
    tunnel(30, 29, 2, None),                  // 77 București–Sofia
    r(30, 35, 3, Some(Yellow)),               // 78 București–Constantinople
    r(29, 35, 3, Some(Blue)),                 // 79 Sofia–Constantinople
    r(29, 37, 3, Some(Purple)),               // 80 Sofia–Athína
    tunnel(29, 28, 2, None),                  // 81 Sofia–Sarajevo
    r(28, 37, 4, Some(Green)),                // 82 Sarajevo–Athína
    r(28, 23, 3, Some(Purple)),               // 83 Sarajevo–Budapest
    r(28, 27, 3, Some(Red)),                  // 84 Sarajevo–Zágráb
    r(27, 23, 2, Some(Orange)),               // 85 Zágráb–Budapest
    r(27, 22, 2, None),                       // 86 Zágráb–Wien
    r(27, 26, 2, None),                       // 87 Zágráb–Venezia
    twin(r(22, 23, 1, Some(Red)), 89),        // 88 Wien–Budapest
    twin(r(22, 23, 1, Some(White)), 88),      // 89 Wien–Budapest
    r(24, 22, 3, Some(Orange)),               // 90 München–Wien
    tunnel(24, 26, 2, Some(Blue)),            // 91 München–Venezia
    tunnel(25, 24, 2, Some(Yellow)),          // 92 Zürich–München
    tunnel(25, 26, 2, Some(Green)),           // 93 Zürich–Venezia
    tunnel(25, 41, 2, Some(Purple)),          // 94 Zürich–Marseille
    r(26, 40, 2, Some(Black)),                // 95 Venezia–Roma
    r(40, 38, 2, Some(White)),                // 96 Roma–Brindisi
    ferry(40, 39, 4, 1),                      // 97 Roma–Palermo
    tunnel(41, 40, 4, None),                  // 98 Marseille–Roma
    ferry(38, 39, 3, 1),                      // 99 Brindisi–Palermo
    ferry(38, 37, 4, 1),                      // 100 Brindisi–Athína
];

/// Long tickets (L1.3).
pub const LONG: [Ticket; 6] = [
    t(39, 18, 20), // Palermo–Moskva
    t(5, 14, 20),  // Brest–Petrograd
    t(45, 12, 20), // Lisboa–Danzig
    t(0, 37, 21),  // Edinburgh–Athína
    t(46, 10, 21), // Cádiz–Stockholm
    t(9, 33, 21),  // København–Erzurum
];

/// Regular tickets (L1.3).
pub const REGULAR: [Ticket; 40] = [
    t(26, 35, 10), // Venezia–Constantinople
    t(1, 22, 10),  // London–Wien
    t(34, 20, 10), // Angora–Kharkov
    t(7, 19, 10),  // Essen–Kyïv
    t(13, 30, 10), // Riga–București
    t(10, 22, 11), // Stockholm–Wien
    t(37, 15, 11), // Athína–Wilno
    t(2, 15, 12),  // Amsterdam–Wilno
    t(11, 18, 12), // Berlin–Moskva
    t(8, 17, 13),  // Frankfurt–Smolensk
    t(40, 36, 8),  // Roma–Smyrna
    t(44, 25, 8),  // Madrid–Zürich
    t(6, 22, 8),   // Paris–Wien
    t(5, 26, 8),   // Brest–Venezia
    t(39, 35, 8),  // Palermo–Constantinople
    t(44, 4, 8),   // Madrid–Dieppe
    t(11, 30, 8),  // Berlin–București
    t(43, 3, 8),   // Barcelona–Bruxelles
    t(11, 40, 9),  // Berlin–Roma
    t(3, 12, 9),   // Bruxelles–Danzig
    t(6, 27, 7),   // Paris–Zágráb
    t(2, 42, 7),   // Amsterdam–Pamplona
    t(1, 11, 7),   // London–Berlin
    t(5, 41, 7),   // Brest–Marseille
    t(0, 6, 7),    // Edinburgh–Paris
    t(41, 7, 8),   // Marseille–Essen
    t(17, 21, 8),  // Smolensk–Rostov
    t(43, 24, 8),  // Barcelona–München
    t(28, 31, 8),  // Sarajevo–Sevastopol
    t(19, 32, 8),  // Kyïv–Sochi
    t(37, 34, 5),  // Athína–Angora
    t(29, 36, 5),  // Sofia–Smyrna
    t(8, 9, 5),    // Frankfurt–København
    t(23, 29, 5),  // Budapest–Sofia
    t(21, 33, 5),  // Rostov–Erzurum
    t(16, 17, 6),  // Warszawa–Smolensk
    t(25, 38, 6),  // Zürich–Brindisi
    t(27, 38, 6),  // Zágráb–Brindisi
    t(19, 14, 6),  // Kyïv–Petrograd
    t(25, 23, 6),  // Zürich–Budapest
];
