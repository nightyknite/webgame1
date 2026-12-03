<div align="center">

![CROWD RUSH — Neon Offensive](docs/banner.svg)

### ひとりじゃ、届かない場所へ。

仲間を増やせ。火力を上げろ。ネオンの街を駆け抜けろ。<br>
ブラウザで遊べる、群衆ラン＆シューティングゲーム。

**[▶ 今すぐプレイ](https://nightyknite.github.io/webgame1/)** · [操作方法](#操作方法) · [開発とテスト](#開発とテスト)

![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-f7df1e?style=flat-square&logo=javascript&logoColor=171b2e)
![Canvas](https://img.shields.io/badge/Rendering-Canvas_2D-62d5f6?style=flat-square)
![Hosting](https://img.shields.io/badge/Hosting-GitHub_Pages-b5ff79?style=flat-square&logo=github)
![Dependencies](https://img.shields.io/badge/Runtime_dependencies-0-b59cff?style=flat-square)

</div>

---

## 30秒で分かる CROWD RUSH

12人の小さな部隊からスタート。人数が増えるゲートを選び、道中の敵を自動射撃で倒しながら進みます。武器アイテムを回収し、障害物とボスの予告攻撃を避け、3つのセクターを突破してください。

**人数が火力になる。移動が勝敗を分ける。**

| 遊びの要素 | 内容 |
| :--- | :--- |
| 人数ゲート | 加算・乗算・減算。選んだレーンで部隊の人数が変化、最大250人 |
| オート射撃 | 射程内の敵を自動攻撃。人数と武器レベルに応じて火力が上昇 |
| 武器アイテム | 金色のアイテムを拾うと、そのラン中の武器レベルがアップ |
| 障害物 | 赤いバリケードは横移動で回避。接触すると仲間を失う |
| ボス戦 | WARDENが片側のレーンを予告攻撃。赤いエリアから退避しよう |
| 強化選択 | ステージクリア後、火力・連射・援軍とシールドのいずれかを選択 |
| 演出 | 立体風の遠近描画、走行アニメーション、着弾粒子、効果音、画面振動 |
| 記録 | ベストスコアをブラウザに保存。アカウント登録不要 |

## 3つのセクター

| SECTOR | ロケーション | 雰囲気 |
| :---: | :--- | :--- |
| 01 | **NEON HARBOR** | シアンの灯りが反射する港湾エリア |
| 02 | **SUNSET INDUSTRY** | 夕焼け色の工業地帯。敵の耐久力も上昇 |
| 03 | **MIDNIGHT CORE** | 紫の光に包まれた最終セクター |

クリア時の強化は次のセクターへ引き継がれます。全滅して再挑戦すると、人数・武器・強化は初期状態に戻ります。

## 操作方法

| 操作 | PC | スマートフォン / タブレット |
| :--- | :--- | :--- |
| 左右移動 | `←` / `→` または `A` / `D`、ドラッグ | ゲーム画面を左右にドラッグ |
| 射撃 | 自動 | 自動 |
| 一時停止 / 再開 | `Space` または右上のボタン | 右上のボタン |
| 音の切り替え | 「音 ON / OFF」ボタン | 「音 ON / OFF」ボタン |
| 強化の選択 | クリア後のカードをクリック | クリア後のカードをタップ |

効果音はプレイ開始後に有効になります。別のウィンドウへ移るとゲームは自動で一時停止します。

### 突破のヒント

- **序盤は人数を確保。** 少人数なら加算、大人数なら乗算が有利になることがあります。
- **金色のアイテムを狙う。** 武器の強化はボス戦でも有効です。
- **ボス戦は移動を優先。** 赤い予告が見えたら反対側へ。射撃は自動で続きます。
- **消耗したら援軍。** シールドは人数より先にダメージを引き受けます。

## 開発とテスト

ビルド・パッケージインストール・APIキーは不要です。HTML / CSS / JavaScriptとブラウザ標準APIだけで動作します。

```sh
git clone https://github.com/nightyknite/webgame1.git
cd webgame1
python3 -m http.server 8000
```

ブラウザで **http://localhost:8000** を開いてください。

テストにはNode.js 22以降を使用します。

```sh
node --check game.js
node --test tests/game.test.cjs
```

自動テストは3ステージの通しプレイ、ゲート、人数上限、全滅、シールド、ボスの予告攻撃、ポーズ、再挑戦、各画面サイズでの描画処理を検証します。CanvasとDOMを代替オブジェクトに置き換えたロジックテストのため、実ブラウザの見た目や音・タッチ操作は別途確認が必要です。

[テスト・レビューの記録](docs/REVIEW.md)

### ファイル構成

```text
webgame1/
├── index.html            # メニュー・HUD・強化選択・リザルト
├── style.css             # レスポンシブUI
├── game.js               # ゲーム進行・描画・入力・効果音
├── tests/game.test.cjs    # Node.js標準テスト
└── docs/
    ├── banner.svg        # リポジトリ用オリジナルバナー
    └── REVIEW.md         # 検証内容と制限
```

### 設計メモ

- Canvas 2Dの遠近投影で、奥行きのあるコースを描画します。
- `requestAnimationFrame`で更新し、フレーム間隔に応じて進行量を計算します。
- 最大人数は250人。描画するキャラクターは最大100体に抑え、人数全体を火力へ反映します。
- 効果音はWeb Audio APIで合成。画像・音声ファイルのダウンロードを待たずに遊べます。
- ベストスコアは`localStorage`へ保存。保存できない環境でもプレイは継続できます。
- ゲーム本体には外部CDN、解析スクリプト、バックエンド通信を使用していません。

## GitHub Pagesへの公開

このリポジトリは`main`ブランチ直下を公開しています。

1. **Settings → Pages**を開く。
2. **Source**を**Deploy from a branch**にする。
3. **main / (root)**を選択し、**Save**。
4. デプロイ完了後、[公開ページ](https://nightyknite.github.io/webgame1/)を開く。

`main`に変更をpushすると更新されます。更新が見えない場合は、デプロイ完了を確認してからページを再読み込みしてください。

---

<div align="center">

**MOVE SMART. GROW STRONG.**

[作戦を開始する](https://nightyknite.github.io/webgame1/)

</div>
