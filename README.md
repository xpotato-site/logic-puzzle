# 論理回路パズル

AND・OR・NOTからゲートを選び、A・Bの4通りの出力を目標の真理値表に合わせる、ブラウザー用パズルです。基本の配線、反転の経路、分岐と合流の3題を、好きな順で遊べます。

## ローカルで試す

Node.js 24で検証しています。以下のローカルプレビューにはPython 3を使います。

~~~sh
node src/logic-gates-puzzle/copy.mjs --check
python -m http.server 8000 --bind 127.0.0.1 --directory dist
~~~

ブラウザーで http://127.0.0.1:8000/logic-gates-puzzle/ を開きます。すべてのゲートを選び「判定する」を押すと、一致しなかった行が文字で分かります。再挑戦に回数制限はありません。選択はページを閉じると消えます。

## 検証

~~~sh
node --test tests/logic-gates-puzzle/circuit.test.mjs tests/logic-gates-puzzle/distribution.test.mjs
~~~

全候補の列挙で、各問題に解が一つだけあることを確かめます。配布ファイルは `node src/logic-gates-puzzle/copy.mjs` で更新します。設計と適用範囲は[設計記録](docs/adr/logic-gates-puzzle.md)を参照してください。

このリポジトリはソースと試作用成果物です。プレイサイトはこの作業では配備していません。
