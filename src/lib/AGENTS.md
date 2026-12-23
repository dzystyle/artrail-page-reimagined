
- Game publishing (teams, audience, leader review, mini-program details) keeps its rules as pure functions in src/lib/game-publish.ts with one device IndexedDB store and a switchable acting identity; never present it as shared, signed-in or submitted to WeChat until accounts and that service are connected. Why: the walkthrough must not imply real access control or a real submission.
