# 論理回路パズルの設計

採用。Xpotato Lab 内で使う独立した静的教材とする。入口は `dist/logic-gates-puzzle/index.html`。配布先の静的プレビューは、同じディレクトリの ES モジュールを JavaScript の MIME 型で返す。ブラウザーでの `file:` 直開きは対象外。

## 回路と難易度

問題は入力 A・B、信号順に並べたスロット、最終出力 Y の参照先、4ビットの目標で定義する。目標の順は 00、01、10、11。各入力線は A、B または手前のスロットを参照する。未知の参照、前方参照、重複名、出力につながらないスロットは開始時にエラーにする。

入力が1本なら NOT、2本なら AND と OR を選べる。回路図が保持する独自データは配置用で、線の接続元、選択肢、入力ラベルには問題の入力線を使う。最終問題では4つのスロットで排他的論理和を合成する。

| 問題 | 構造 | 合法な割当て | 解 |
| --- | --- | ---: | ---: |
| 基本の配線 | 2入力のゲート1個 | 2 | 1 |
| 反転の経路 | 途中の信号を反転し、元の入力と合流 | 4 | 1 |
| 分岐と合流 | 並列の2経路を作り、片側を反転して合流 | 8 | 1 |

全列挙テストは、4行を1つの整数に詰めて演算する独立した検算器と、各行を個別に評価するゲーム本体の出力を毎回照合する。すべての合法な割当てについて4行が一致するものを数える。

## 1回の試行

選択すると出力 Y が更新される。「判定する」で4行の一致を確定する。未選択の信号が出力に届く間は出力も未定とする。不一致のときは選択と判定結果をそのまま表示する。どのゲートも選び直せて、1つ変更すると判定は「編集中」に戻る。リセットは現在の問題を空にする。他の問題を選ぶと新しい試行が始まる。

静止した回路図には日本語の説明を付け、各選択欄にも入力元を記す。狭い画面では複雑な図を信号経路のテキストに切り替える。入力は標準の選択欄とボタンで行い、判定結果は `role="status"` で伝える。ゲートの手引きは必要なときに開ける。

## 配布と検証

HTML、CSS、ES モジュールと自作の回路記号をそのまま配布する。試行はページ内のメモリに保持する。CSP はスクリプト、スタイル、画像を同一オリジンに限定し、`connect-src 'none'` を指定する。

リポジトリのルートで次を実行する。コピーの対象は7ファイルで、内容が違うファイルだけを書き込む。`--check` は余分な項目、ファイルの欠落、1バイトでも異なる内容を検出して終了コード1を返す。

~~~powershell
node src/logic-gates-puzzle/copy.mjs
node src/logic-gates-puzzle/copy.mjs --check
node --test --test-isolation=none tests/logic-gates-puzzle/circuit.test.mjs tests/logic-gates-puzzle/distribution.test.mjs
~~~

## 任意のブラウザー試験

`tests/logic-gates-puzzle/browser.spec.cjs` は Playwright Test 用。試験側が配布ファイルを読み、ブラウザーからの要求にメモリ内で応答する。HTTP サーバーの起動は不要。キーボードによる未選択・不一致・再試行・成功、手引きの開閉、320px 幅での経路表示、長いラベル、操作対象の大きさを調べる。

既設の Playwright Test と Chromium 系ブラウザーのある Windows 試験環境で実行できる。外部にあるランナーを使う場合は `PUZZLE_PLAYWRIGHT_TEST` にそのランナーと同じ `@playwright/test` パッケージの絶対パスを指定する。`PUZZLE_BROWSER_EXECUTABLE` でインストール済みブラウザーの実行ファイルも指定できる。次の例では、試験担当者が `$playwrightCli` に既設の CLI、`$taskTemp` に登録済みの作業用一時ディレクトリを設定している。

~~~powershell
$env:TEMP = $taskTemp
$env:TMP = $taskTemp
& $playwrightCli test tests/logic-gates-puzzle/browser.spec.cjs --browser=chromium --workers=1 --reporter=line --output "$taskTemp/playwright-results"
~~~

ランナーの標準フィクスチャがページ、コンテキスト、専用ブラウザーを終了する。ブラウザー試験の実行結果は、Node の検証結果とは別に記録する。
