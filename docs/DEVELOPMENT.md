# 開発・検証・配信

思想と規約は [AGENTS.md](../AGENTS.md) が正本です。

## 起動
Node.js 22以上。`npm run dev` で http://127.0.0.1:5173 。ポート変更は `npm run dev -- --port 5180` またはPORT環境変数。Ctrl+Cで終了。同じWi-Fiのスマホ・タブレットで試すときは `npm run dev:lan`（0.0.0.0で待ち受け、スマホ用URLを表示）。ランタイムの依存・ビルドはありません。

## 検証
`npm install` で唯一のdevDependency @playwright/testを導入。

| コマンド | 内容 |
|---|---|
| `npm run registry` | game.jsonから一覧生成 |
| `npm test` | 純粋ルール・短いシード付きAI対戦・一覧検証 |
| `npm run check` | registry差分チェック + node --test |
| `npm run balance -- --seeds 30` | 別枠の大量AI対戦。勝率・移動停滞を出力 |
| `npm run balance:doubutsu -- --seeds 16` | 動物レースのAIだけ8ひき対戦。動物×コースの平均順位・タイム・落下・完走を出力（未完走があれば終了コード1） |
| `npm run test:e2e` | Chromium、1 worker。サーバーは自動起動・終了 |

Chromiumがなければ `npx playwright install chromium`。Windowsでは既存の%LOCALAPPDATA%/ms-playwright内のChromiumも利用できます。明示指定はPLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH環境変数。E2E時は別のサーバー・テストを停止。`npm run test:e2e`のラッパーが同一プロセス内にHTTPサーバーを持ち、試験後にcloseします（Windowsのプロセスツリー終了待ちを回避）。スクショはtest-results/screenshotsに保存。必ず実際に開き、はみ出し・HUD重なり・黒画面を確認。

既存の開発サーバーで5173番が使われている場合は、PowerShellで `$env:KGL_TEST_PORT="0"` を設定してからE2Eを実行すると空きポートを使います。接続先はラッパーが `KGL_BASE_URL` でPlaywrightへ渡します。新しいspecで追加のBrowserContextを作る際も `test.info().project.use.baseURL` を使用します。

ゲームの `?debug=1&seed=42` は再現用。`&duration=20` で試合短縮、`&result=runner` / `hunter` で保存しない結果プレビュー。`&autoplay=1` はプレイヤーもAI。通常URLではデバッグ無効。

スクショは `node scripts/snap.mjs <outDir> [name=url@WxH@waitMs ...]`（省略時は既定4枚）。Chromiumと内蔵の空きポートサーバーを終了まで共有し、1ページずつ撮影。別ブラウザ・サーバー・重い処理は同時起動しない。
プレイ直行は `?debug=1&seed=5&start=runner&autoplay=1&elapsed=18`（`start=hunter`も可）。描画確認は `&view=mission` / `cage` / `goal`、`&view=goal&gate=open`（見た目だけ開放）。

## GitHub Pages
Settings → Pages → SourceでGitHub Actionsを選択。mainへのpush時に.github/workflows/pages.ymlがregistry整合性・Nodeテストの成功後、静的ファイルを配信。npm installもビルドも不要。サブディレクトリURLでも動作。

保存は端末・ブラウザごと。保存禁止・破損でもプレイ可能。ブラウザデータ削除で進行が消えます。
