# Popeye Gold

E. C. Segar, Thimble Theatre (1929). Only the US public-domain early comic-strip sailor is used. Original logo, pirates and levels. Trademark rights and copyright outside the US may vary. No endorsement implied.
An independent tribute to classic dig-and-collect puzzle platformers; no code, artwork, levels, sound or names from any other game are used.

Phaser 4.2.1 (MIT, lib/LICENSE.md). Lilita One from Google Fonts (assets/OFL.txt).
Platform modules and translation system adapted from JawkGames/popeyediner.

## Artwork
assets/src (hero, items) were generated with OpenAI image generation for JawkGames/popeyecube and reused here. The harbor, bricks, steel plates, ladders, ropes and the cover are drawn in code (js/art.js).

## Audio (assets/audio, .ogg + .mp3)
Effects from Wyzowl SFX Kit (https://github.com/wyzowl/sfx-kit), CC0 1.0. Brick crumbling, hole refilling and the pirate thud are synthesized in code (js/audio.js).

|File|Source|Use|
|---|---|---|
| push | impacts/impact-light-firm| digging, spinach punch |
| bell | everyday-props/props-shop-bell| hidden ladder appears |
| tip | money/money-coin-drop| gold coin collected |
| register | money/money-register| hidden ladder appears |
| angry | notifications/notification-failure-thud| pirate crushed / knocked away |
| applause | celebration/celebration-applause-small| level done |
| pickup | notifications/notification-success-sparkle| spinach |
| die | notifications/notification-failure-fall| lose a life |
| clear | notifications/notification-success-fanfare| level done |
| victory | celebration/celebration-fireworks| last level of a round done |
| gameover | notifications/notification-failure-low| game over |
| life | notifications/notification-success-flourish| extra life |
| click | interface/click-button-medium| buttons |

Music: Harbor Run (harbor) — original instrumental made for Popeye Tank, CC0 1.0.
