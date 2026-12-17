LifeLegend 1.4.0 — how to use
====================================

LifeLegend reads your SP Football Life 2027 Become a Legend save and builds a world that reacts to every match: a national
daily (La Transversale, or the name you give it), a social network (Kop, with your club's fan community), a mailbox
(Mails: your agent, coach, press, family), your career file and Influence (convince your coach and your club), your
club's private group (Vestiaire), your life off the pitch (LifeStyle), a stats site (Scoreline) and your encyclopedia
page (Panthéon).

LIFELEGEND IS FICTION. Real players, coaches and clubs come from your game, but everything they are made to say or do
(quotes, posts, reactions, emails) is written by AI: these are not their words. Never present these texts as real or
attribute them to the people concerned outside LifeLegend. Unofficial fan mod, not affiliated with Konami, Football
Life, any club, competition or player.



NEW IN THIS VERSION
-------------------
- LifeStyle: your life off the pitch. Your money and investments, a shop with real brands, your loved ones, your love
  life, a review at the end of each season, and decisions that get the press, Kop and your club talking.
- Influence has its own page, with a Tactics tab: your club's game plan (7 instructions and 3 sliders) to ask your
  coach for. What he accepts, a rest or a training-point bonus can be written into the game.
- Kop becomes a community: your club's fans, football stars reacting to your posts, private messages to any player in
  the game, "nod" journalists in 12 countries.
- La Licence: your created player's story, from his birth to his first dressing room, written by the AI; his dreams
  are followed throughout his career.
- Ollama: AI on your PC, free and without a key, or as a backup when your usual AI can no longer write.
- A pre-match press conference with your coach, a teammate in the press room, your teammates' characters, emails from
  your family and your childhood friend.
- Panthéon: a career score out of 1000, 26 achievements, your retirement told, the heir of an old career.
- More faithful to your save: extra time and penalty shoot-outs, the order of the goals, the title celebrated as soon
  as it is won, every Football Life 2027 team with its crest, Apertura and Clausura, transfer window dates.
The full details of each version are in CHANGELOG.md (in French). When LifeLegend opens, a "What's new" window sums
them up too (Settings › About to see it again).


WHAT YOU NEED
-------------
- Windows 10 or 11, 64-bit.
- SP Football Life 2027 with a Become a Legend career.
  eFootball PES 2021 SEASON UPDATE is still supported, but Football Life 2027 is the version LifeLegend follows.
- The Football Life 2027 save key: a 64-byte file that LifeLegend does not provide. Download it from the PES Smoke Patch
  website, section "Edit File Encryption", link "Download FL27 Encryption Key":
  https://www.pessmokepatch.com/p/customizations-and-mods.html
  Without it your save stays locked. PES 2021 does not need one.
- An AI to write your world:
  - a free key: Google AI Studio (https://aistudio.google.com) or Groq (https://console.groq.com);
  - or a paid key: Anthropic (Claude), OpenAI, Mistral AI, DeepSeek, xAI (Grok), Cerebras, OpenRouter, or any
    OpenAI-compatible service;
  - or, without a key, Ollama on your PC (https://ollama.com), free, with the gemma4:12b model (about 8 GB to download
    with the command "ollama pull gemma4:12b"). It writes less well than Gemini, but has no quota.
- An Internet connection while syncing (except with Ollama alone).


INSTALL
-------
1. Unzip the LifeLegend-1.4.0-win-x64 folder anywhere (Documents, Desktop, a USB stick…), but not in "Program Files".
   Nothing is installed in Windows.
2. Run LifeLegend.exe.
3. Windows may show "Windows protected your PC": LifeLegend is not digitally signed. Click "More info", then
   "Run anyway".
4. Optional shortcut: right-click LifeLegend.exe › "Show more options" › "Create shortcut".


FIRST RUN
---------
A setup window guides you:
1. Your save: in the game, start Become a Legend, create your player and save your career. LifeLegend looks for your
   careers in Documents\SPGAME\Football Life\2027\save. Pick yours (BL00000000 for "Become a Legend 01", BL00000001
   for 02…). If it is locked, add the save key with the button that appears.
2. Your game: the game folder (for player names and crests), found by itself or to choose, and writing to the save
   (off: leave it that way if you don't want to take any risk).
3. Your AI key: choose the provider, paste your key (nothing to paste with Ollama).
4. His biography: say whether your player is created or real. For a created player, La Licence asks its questions and
   the AI writes his story. You can also do it later: Settings › Your player › Your story.
5. Click the button that publishes the first edition. The first sync takes a few minutes: the AI writes the whole
   first edition.
You can change the language in Settings (the gear icon, top right), Appearance tab. It applies to the interface and to
everything the AI writes.


AFTER THAT
----------
- After each match: save in the game, then sync with the gold button at the bottom left. With nothing new, no request
  is sent to the AI.
- Automatic sync (Settings › Save file): LifeLegend syncs as soon as the game saves. Turn on the game's autosave too.
- On Kop you can post whenever you like: replies arrive straight away.
- Before and after some matches, the journalists wait for you at a press conference: a window opens on La Transversale.
- What you ask your coach or your club goes through Influence; their answers arrive in Mails.


YOUR SAVE AND YOUR DATA
-----------------------
- LifeLegend READS your save. It only writes to it in the following cases, always with the game closed and with a copy
  of your save each time:
  - when you click "Apply in the game" under an email from your club or your coach: your suspension (1 or 2 matches,
    like after a red card), a rest or the bench (your coach sets your positions in "Preferred position"), your
    training-point bonus. Nothing is written unless you click;
  - with the option "Influence: real effects in the game" (Settings › Save file, off by default): a formation or a
    tactic (instructions and sliders) agreed by your coach, when you click "Write to the game" (Influence › Decisions);
    a transfer agreed by your club (experimental);
  - with the option "Offer redirection" (experimental, off by default): a real offer received in the game, moved to
    another club's name by your agent.
- A save enlarged by game mods (FL Mod Studio, GigaPack…) is read normally. The only things LifeLegend writes to it are
  the tactic, the suspension, training points and rest; never the formation, transfers or offers, even with these
  options on.
- Your settings and careers are in %APPDATA%\LiveTweet\data (paste this path into File Explorer).
- Your AI key is encrypted with your Windows account and only sent to the chosen provider. Your save key stays on this
  PC and is never sent anywhere.
- At each sync, LifeLegend sends that provider the facts of your career (matches, stats, player and club names) and
  your posts, so it can write. What you write on Kop, in Mails, in Vestiaire and in La Licence is sent too, so that
  people can answer. With Ollama, everything stays on your PC. If you dictate an answer at a press conference, your
  voice goes to Google (Gemini) to be transcribed, only when you use the microphone. When it opens, LifeLegend also
  asks its GitHub page for the latest version number, without sending anything about you (can be turned off in
  Settings › About). Nothing else leaves your computer.
- LifeLegend contains no game file: names, crests, faces and boots are read from your game and stay on your computer.


UPDATE
------
When LifeLegend opens, a small window tells you when a new version is out; Settings › About › "Check for updates"
tells you too. To install it, download the new folder, unzip it, then delete the old one. Your careers and settings
stay: they are kept in %APPDATA%\LiveTweet, not in the LifeLegend folder.


UNINSTALL
---------
Delete the LifeLegend-1.4.0-win-x64 folder and, to erase your careers, the %APPDATA%\LiveTweet folder.


IF SOMETHING GOES WRONG
-----------------------
- "Key rejected": check your AI key in Settings.
- Overloaded models: this is temporary, try again in a few minutes. LifeLegend already switches models by itself.
- Daily quota used up: a free Google key has a daily request limit, renewed at midnight Pacific time. Until then, you
  can use a Groq key, which is free too, or tick "Backup on your PC" (Settings › Artificial intelligence) if Ollama is
  installed.
- Slow syncs or an AI that is often overloaded: tick "Core content only" (Settings › Artificial intelligence).
  LifeLegend then only covers you, your club and your league.
- No save found: Settings › Save file › "Choose another file…".
- "Locked save": the Football Life 2027 save key is missing (see WHAT YOU NEED).
- Player names missing: Settings › Save file › Player names › "Choose the game folder…" (Football Life's, or PES
  2021's).
- A problem: Settings › About › "Prepare the report". LifeLegend saves a text file (version, useful settings,
  latest error messages), without your AI key, your email address or your texts. Read it, then send it with your
  game version and what you were doing. Nothing is sent automatically.


LICENCE
-------
LifeLegend is released under the MIT licence (LICENSE.txt). Fonts, icons, reused layouts and bundled software have
their own licences: THIRD-PARTY-NOTICES.txt, LICENSE.electron.txt and LICENSES.chromium.html. The LifeStyle shop
photos come from pngimg.com (CC BY-NC 4.0) and pngegg.com: non-commercial use only.
