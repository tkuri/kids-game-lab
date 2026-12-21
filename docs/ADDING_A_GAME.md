# ゲームを追加する

規約の正本は [AGENTS.md](../AGENTS.md)。ゲーム固有の判断・課題はdesign/spec.mdへ。

1. **原文保存**: 企画書をgames/<id>/design/proposal.md、イメージ画像を参考画像として無改変で保存。子どもの手描き・手書きの写真は保存せず、内容と特徴をspecに書き起こす。原文を全文読み、核となる面白さをつかむ。
2. **ひな形作成**: `npm run new-game -- my-game "ゲームの なまえ"`。_templateをコピーし、storage用ID・game.jsonを置換、registry生成。すぐ動く「ほしあつめ」を原案に合わせて作り直す。
3. **spec作成**: 目標・操作・勝敗・ルール・演出・AI・保存・検証方法、原案から変える点と理由を記載。
4. **実装**: 開始→遊び→結果→再挑戦を先に作る。独立ゲームとポータルへの相対リンク。別技術もゲーム単位で可、過剰な共通化は避ける。
5. **検証**: 関連ロジック・必要なAI対戦、PC・スマホ横・縦の操作とスクショ、音・保存不能時を確認。子どもの感想で改善する。
6. **登録**: game.jsonのtitle/titleKana/description/thumbnail/tags/age/author/status/version/themeColor/entry/addedAtを整える。entryとthumbnailはゲーム内相対パス。サムネイルは原案に添付されたゲームのイメージ画像から作る: `scripts/thumbnails.mjs` に元画像と16:10の切り出し範囲を足して `npm run thumbnails`（ポータルのカード左下にはバッジが重なるので、タイトルが隠れない範囲を選ぶ）。`age` は `{ "minGrade": 1〜6, "note": "ひらがなの みじかい ひとこと（24文字まで）" }` で、ポータルのカードに「◯ねんせい から」と1〜6年の目盛りで出る。原案の対象年齢、読む量（漢字・ひらがな）、計算や操作の難しさから決め、理由をspecに書く。`npm run registry` → `npm run check`。一覧を手編集しない。
7. **記録**: 結果・バランス・課題をspec末尾へ。README/CLAUDE.mdに規約を重複させない。
