# 配信方式の代替調査

2026-12-11。現行の配信は暫定策である：束（`face1.pmtiles`、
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
