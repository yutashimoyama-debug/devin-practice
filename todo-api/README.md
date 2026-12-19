# ToDo API

TypeScript + Express で作成したシンプルな ToDo 管理 REST API です。データはメモリ上の配列で管理するため、サーバーを再起動すると消えます。

## 必要環境

- Node.js 18 以上（動作確認: v24）
- npm

## セットアップと実行

```bash
npm install        # 依存関係のインストール

npm run dev        # 開発モードで起動（ts-node）
# または
npm run build      # TypeScript を dist/ にビルド
npm start          # ビルド済みのサーバーを起動
```

デフォルトで `http://localhost:3000` で起動します。ポートは環境変数 `PORT` で変更できます（例: `PORT=4000 npm start`）。

## テスト

```bash
npm test
```

Jest + Supertest で、ストア（`TodoStore`）の単体テストと各エンドポイントのテストを実行します。

## API

ToDo の形式:

```json
{ "id": 1, "title": "牛乳を買う", "completed": false, "createdAt": "2026-12-19T13:00:00.000Z" }
```

| メソッド | パス | ボディ | 成功時 | エラー |
|---|---|---|---|---|
| POST | `/todos` | `{ "title": string }` | 201 作成した ToDo | 400 title が空 |
| GET | `/todos` | - | 200 ToDo の配列 | - |
| PATCH | `/todos/:id` | `{ "completed": boolean }` | 200 更新後の ToDo | 400 不正な id / completed、404 該当なし |
| DELETE | `/todos/:id` | - | 204 ボディなし | 400 不正な id、404 該当なし |

### curl の例

```bash
curl -X POST http://localhost:3000/todos -H "Content-Type: application/json" -d '{"title":"牛乳を買う"}'
curl http://localhost:3000/todos
curl -X PATCH http://localhost:3000/todos/1 -H "Content-Type: application/json" -d '{"completed":true}'
curl -X DELETE http://localhost:3000/todos/1
```

## ディレクトリ構成

```
src/
  app.ts        # Express アプリとルーティング
  todoStore.ts  # メモリ上の ToDo ストア
  index.ts      # サーバー起動
tests/
  app.test.ts        # API のテスト
  todoStore.test.ts  # ストアの単体テスト
```
