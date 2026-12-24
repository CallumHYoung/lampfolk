# Lampfolk

Paper people on a quiet pond. You make a person, furnish a room, collect origami, and walk through each other's doors.

![A Godot player and a browser player on the Landing](media/together.png)

Two versions of one game: a browser version (a world in Omnia) and a Godot version. They share the same people,
furniture, rooms, prices and rules, and players of both can meet in the same rooms.

## Play

| | |
| --- | --- |
| Browser | https://callumhyoung.github.io/lampfolk/, or `npm run dev`, then http://localhost:5192 |
| Godot, built | `./play.ps1` (or `godot/build/Lampfolk.exe`) |
| Godot, editor | open the `godot` folder in Godot 4.7 |

Nothing to install beyond Node 22 and Godot. `npm run dev` also runs the village, the relay that lets the Godot game and the
browser game see each other. In the Godot game its address is under Rooms; everyone types the same one. The game also works
alone, with no village.

Click the floor to walk, or use the arrow keys or WASD. Click a thing to use it. Space uses the nearest thing. T is chat.

## The rules

- **Origami is the money, and it is rare.** You start with 10. Most things cost 1 to 5, a bigger room costs 10.
- **Ways to get one in a day:** 1 letter by your door, 1 sheet folded at your desk, 2 cranes caught on the Landing, 1 small wish
  done. Giving a friend one costs you nothing (1 a day), and you can be given up to 3.
- **Reasons to visit.** Every room grows a flower by its door, a different one each day. Pick one: 1 for you, 1 for whoever lives
  there, and 1 more if you never had that kind. There are eight kinds. Going out also pays 1 when all eight beds are open.
- **The Paper Garden** is through the leafy gate on the Landing. Its beds open for the flowers the people standing in it have found,
  so it takes a few of you. Fern keeps something for whoever finds all eight.
- **Two at a time.** Paper sumo, the seesaw, the swing, the picnic, group photographs, and a guest book your visitors sign.
- **Furniture does things.** Seats, beds, tubs, lamps, tea, books, records, a koto, a drum, chimes, plants that grow when watered.
- **Doors.** Your room's door opens on the Landing. Every door there is somebody's room, the lamp over it is lit when they are home.
  You can close your room to visitors.
- Nobody else can move your furniture or spend your origami.

## Change something

| To change | Edit | Then |
| --- | --- | --- |
| Prices, rooms, people who live there, wishes, letters, stories, folds | `web/data/game.json` | `npm run bake` |
| A piece of furniture's shape | `web/js/things.js` and `web/js/more.js` | `npm run bake` |
| A head, hat, outfit or face | `web/js/people.js` | `npm run bake` |
| The money rules | `web/js/rules.js` and `godot/scripts/rules.gd` | `npm run bake`, then the check below |
| Sumo, telescope, photographs, guest book, flowers | `web/js/play.js` and `godot/scripts/play.gd` | |
| Sounds and the three records (all made from code) | `tools/sounds.mjs` | `npm run sounds`, `npm run bake` |
| The look | `web/js/shaders.js` and `godot/shaders/` | |

The browser version is where shapes and data live. `npm run bake` packs them for Godot.
Walking, menus and drawing are written twice, once for each version, with the same names, so a change to one is easy to find in the other.

`godot --headless --path godot -s tests/check.gd` checks that both versions agree on the rules.
`npm run godot` builds the Windows game (with Godot 4.7 on the PATH, or its path in `godot-path.txt`).

`godot/tests/driver.gd` lets the game play itself for tests and films: write a script that extends it and start the game with
`-- --drive=<script> --out=<folder> --save=test --solo`.

## Where it lives

https://callumhyoung.github.io/lampfolk/, and through its door in [Omnia](https://callumhyoung.github.io/omnia/). Every push to
`main` puts the `web` folder live. `omnia-world.json` is a copy of Omnia's own `worlds/lampfolk.json`.

In Omnia, players meet through Omnia itself, so the browser version needs no server. The Godot version does: run
`tools/serve.mjs` on a server (`PORT` and `HOST` set where it listens) and give friends the `wss://…/village` address. To let
browser players into that same village, add `?village=wss://…/village` to the web address.

## Messages from other players

Everything that arrives is treated as untrusted: unknown furniture, odd numbers and long names are thrown away, and text is only
ever shown as text. The relay passes messages on, caps their size and rate, and stores nothing.

## Fonts

The Godot version carries Zen Antique Soft and Figtree, both under the SIL Open Font License (`godot/art/*-OFL.txt`).
