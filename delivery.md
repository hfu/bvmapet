# 配信方式

## 現行方式（2026-12-26）

束は Source Cooperative の静的ファイルで、libre と ortho が HTTP Range で直接読む。
場所は `src/regions.js` の `BUNDLE_LOCATION`
（`https://data.source.coop/smartmaps/foil4gr1/bvmapet/authalic-2026-12-25/`）で、地域ごとのフォルダ
（`hokkaido/`、`syowa/`）に `index.json` と face ごとの PMTiles を置く。
緯度は authalic。公開前に `equat check` を通す。公開済みの束は上書きせず、
日付の付いた新しいフォルダに置いて参照を切り替える。内容は
[authalic.md](authalic.md)。

stars の geodetic 束は、古いページ（`docs/bundle/` のカタログ）のために残っている。
削除は stars 側で、公開サイトの確認と hfu の確認の後に行う。

## 旧方式（2026-12-14、geodetic）

libre と ortho は stars の Martin に HEALPix の `order/ix/iy` を指定して
タイルを取得する。Y は反転しない。URL のクエリー文字列と Martin の
TileJSON の bounds は使わない。HTTP 204 は空セルとして扱う。

北海道は face 1 の MLT v1、昭和基地は face 8 の MVT。北海道は order 2〜14 の完成束を配信する。stars のソース ID とタイル URL は
差し替え前と同じ。利用可能な order はサイト側のカタログで指定する。

`sw.js` は以前のブラウザに登録されたサービスワーカーを退役させるために残す。

## 旧方式の記録（2026-12-11）

Fujimura の決定により、束の配信は自前配信（stars、Raspberry
Pi）へ移行した。2026-12-11 に次の2束を公開済みである。

- `https://depot.optgeo.org/equaltiles-hokkaido-face1.pmtiles`
  （86,873,668 B、SHA-256 `b1722d0a…`、order 11–14、48,655タイル。
  札幌・宗谷・択捉の初期版で、2026-12-11 に sapporo 束
  `equaltiles-sapporo-face1.pmtiles`（13,942,498 B、974タイル）を
  置き換えた。旧束は depot に残し、削除しない）
- `https://depot.optgeo.org/equaltiles-syowa-face8.pmtiles`
  （1,626,978 B、SHA-256 `78dd17cb…`、order 11–14、108タイル）
- マニフェストは同じ場所の `<名前>.manifest.json`
  （SHA-256、バイト数、order 範囲、出典表記）。

depot は Range 206、CORS `*`、OPTIONS 204 を確認済みで、全体
取得の SHA-256 もマニフェストと一致する。Martin にも同じ名前
で自動登録される（TileJSON は `stars.optgeo.org/<名前>`。タイル
番地は HEALPix であり Web メルカトルではない）。

サイト側の読み方は2通りである。libre 版は depot の URL を
直接読む。ortho 版のエンジン（`createHpxVtSource`）は
`<base>/index.json` と裸のファイル名という目録契約のため絶対
URL を指せず、目録 `index.json` はサイト側（`docs/bundle/`）
に残し、`sw.js` が目録の指す束リクエストを depot へ Range
ごとプロキシする。エンジンが絶対 URL を受け付けるようになれば
SW は退役できる。

base64 部品＋SW 再構成の旧方式は終了した。部品ファイル
（`face1.pmtiles.b64-0..4`）は push 経路で削除できないため
リポジトリに残るが、サイトは読まない。

### 今後の更新規則

- 内容を変えるときは、版が分かる新しいファイル名にする：
  `equaltiles-<地域>-face<N>-<ハッシュ先頭8桁>.pmtiles`。
  depot は最長4時間のキャッシュを許すため、同じ名前で
  差し替えると新旧の Range が混ざる可能性がある。同名の
  上書き・削除はしない。
- 公開は束とマニフェストの組を stars 側へ渡して行う
  （承認範囲の明記つき）。公開後、サイト側の参照
  （`src/regions.js`、`index.json`、`public/sw.js`）を
  新しい名前に向けて再ビルドする。

以下は決定前の代替調査（2026-12-11）であり、記録として残す。
推奨だった GitHub Actions 方式は採用しなかった。

## 代替調査（決定前）

2026-12-11。当時の配信は暫定策であった：束（`face1.pmtiles`、
約14 MBのバイナリ）は、リポジトリへの push 経路
（GitHub connector の `push_files`）が UTF-8 テキストのみ・
1ファイル約5.27 MBまでしか運べないため、base64 テキスト
部品（`face1.pmtiles.b64-0..4`）として `public/bundle/` と
`docs/bundle/` の両方に置き、Service Worker（`sw.js`）が
ブラウザ側で再構成して SHA-256 を照合し、Range リクエストに
答える。動いてはいるが、リポジトリは部品で約37 MB膨らみ、
束の差し替えは部品1ファイルずつ10回前後の push になる。

この文書は代替の調査と推奨である。移行の実施は Fujimura の
判断待ちとし、ここでは行わない。CORS／Range の可否は
2026-12-11 に実測したものを含む。

## 候補の比較

| 方式 | CORS | Range | サイズ上限・運用 | 判定 |
|---|---|---|---|---|
| **GitHub Actions で復元して Pages に実バイナリを載せる** | Pages は `Access-Control-Allow-Origin: *`（実測） | 206（実測） | 部品はテキスト push のまま。Actions が base64 を復元し `upload-pages-artifact`＋`deploy-pages` で配信。SW 削除可 | **推奨** |
| 自前配信（Pi＋Caddy/nginx 等） | 自分で設定可 | 自分で設定可 | 自己主権は最大。stars 配信の前例あり。ただし可用性と運用が自分の責任になる | 次点 |
| Source Cooperative | 可（実測） | 206（実測） | 技術的には理想的。ただし beta、将来料金未確定、外部依存。ツアー配信では SC を dis-con とした既定方針と不整合 | 見送り |
| Cloudflare R2 | 可 | 可 | 技術的には最良級。ただし課金と自己主権の方針（dorayaki／stars で課金案を謝絶した経緯）と衝突 | 低推奨 |
| GitHub Releases アセット直接 fetch | **なし（実測）** | 206（実測） | CORS が無いためブラウザから読めない | 不可 |
| Git LFS 直接配信 | — | — | 公式に Pages 配信不可 | 不可 |
| jsDelivr | 可 | **無視され全量返却（実測）** | PMTiles の Range 読みが成立しない | 不適 |
| Hugging Face Hub | 可 | 可 | 用途外、レート制限あり | 不適 |

補足の実測：Pages の実バイナリは Range 206＋
`Access-Control-Allow-Origin: *` を返す。旧 Firefox の
gzip Range 問題は Firefox 148 で修正済み。Pages の帯域
100 GB/月ソフトリミットは残るが、現行方式でも同じ制約下に
ある。

## 推奨：GitHub Actions 復元方式

- リポジトリ内の置き方は今のまま（base64 部品をテキストで
  push）。更新作業はエージェント側で完結する。
- Actions ワークフローが部品を復元して実バイナリ
  `face1.pmtiles` を作り、サイト一式とともに Pages へ
  デプロイする。ハッシュ付きファイル名
  （例 `face1.<sha256先頭>.pmtiles`）にするとキャッシュ
  無効化が確実になる。
- ブラウザ側は実ファイルを Range で直接読む。Service
  Worker は退役できる（現行 `sw.js` は実ファイルがあれば
  退く設計なので、移行期の共存も可能）。
- 所有者の作業は一度だけ：Pages の配信元を
  「GitHub Actions」に切り替える設定変更。外部サービスの
  追加契約はない。

移行しない場合の現行方式の維持コストも明記しておく：
束差し替えのたびに部品10ファイル前後の push（1ファイル
1コール）、リポジトリの肥大、初回訪問時の全量ダウンロード
＋再構成（Range の利点が初回に効かない）。束が増える
（地域展開など）とこのコストは比例して増える。
