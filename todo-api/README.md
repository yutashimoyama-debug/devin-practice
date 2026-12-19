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

Jest + Supertest で、ストア（`TodoStore`）とバリデーションの単体テスト、各エンドポイントのテストを実行します。

## API

ToDo の形式:

```json
{
  "id": 1,
  "title": "牛乳を買う",
  "completed": false,
  "dueDate": "2026-12-31",
  "priority": "high",
  "createdAt": "2026-12-19T13:00:00.000Z"
}
```

| フィールド | 型 | 説明 |
|---|---|---|
| `title` | string | 必須。前後の空白は除去される |
| `completed` | boolean | 作成時は `false` |
| `dueDate` | string \| null | 任意。ISO 8601 の日付（`YYYY-MM-DD`）。未指定なら `null` |
| `priority` | `"low"` \| `"medium"` \| `"high"` | 任意。既定値は `"medium"` |

### エンドポイント

| メソッド | パス | ボディ / クエリ | 成功時 | エラー |
|---|---|---|---|---|
| POST | `/todos` | `{ "title", "dueDate"?, "priority"? }`（その他の項目は無視） | 201 作成した ToDo | 400 title が空、または dueDate / priority が不正 |
| GET | `/todos` | クエリ（下記の絞り込み） | 200 ToDo の配列 | 400 クエリが不正 |
| PATCH | `/todos/:id` | `{ "title"?, "completed"?, "dueDate"?, "priority"? }`（1 つ以上） | 200 更新後の ToDo | 400 id / 値が不正、または更新項目がない。404 該当なし |
| DELETE | `/todos/:id` | - | 204 ボディなし | 400 不正な id、404 該当なし |

- `:id` は先頭が 0 でない正の整数のみ受け付けます。
- エラー時は `{ "error": "..." }` 形式の JSON を返します。リクエストボディが不正な JSON の場合は 400 `{ "error": "invalid JSON body" }` を返します。
- PATCH は指定した項目だけを更新します。`"dueDate": null` を指定すると期限日を削除します。1 つでも不正な値があれば何も更新せず 400 を返します。

### GET /todos の絞り込み

| クエリ | 例 | 条件 |
|---|---|---|
| `completed` | `true` / `false` | 完了状態が一致 |
| `priority` | `low` / `medium` / `high` | 優先度が一致 |
| `dueDate` | `2026-12-31` | 期限日が一致 |
| `dueBefore` | `2026-12-31` | 期限日がこの日より前（当日は含まない） |
| `dueAfter` | `2026-12-31` | 期限日がこの日より後（当日は含まない） |

- 複数のクエリを指定すると AND 条件で絞り込みます。
- `dueDate` / `dueBefore` / `dueAfter` を指定した場合、期限日のない ToDo は結果に含まれません。
- 不正な値、または同じクエリを複数回指定した場合は 400 を返します。

### curl の例

```bash
# 追加（期限日と優先度は省略可）
curl -X POST http://localhost:3000/todos -H "Content-Type: application/json" \
  -d '{"title":"牛乳を買う","dueDate":"2026-12-31","priority":"high"}'

# 一覧取得
curl http://localhost:3000/todos

# 絞り込み: 未完了かつ優先度 high
curl "http://localhost:3000/todos?completed=false&priority=high"

# 絞り込み: 2027-01-01 より前が期限のもの
curl "http://localhost:3000/todos?dueBefore=2027-01-01"

# 更新: 完了にする
curl -X PATCH http://localhost:3000/todos/1 -H "Content-Type: application/json" -d '{"completed":true}'

# 更新: タイトル・期限日・優先度をまとめて変更
curl -X PATCH http://localhost:3000/todos/1 -H "Content-Type: application/json" \
  -d '{"title":"牛乳とパンを買う","dueDate":"2027-01-05","priority":"low"}'

# 更新: 期限日を削除
curl -X PATCH http://localhost:3000/todos/1 -H "Content-Type: application/json" -d '{"dueDate":null}'

# 削除
curl -X DELETE http://localhost:3000/todos/1
```

## ディレクトリ構成

```
src/
  app.ts        # Express アプリとルーティング
  todoStore.ts  # メモリ上の ToDo ストア（追加・絞り込み・更新・削除）
  validation.ts # 日付と優先度のバリデーション
  index.ts      # サーバー起動
tests/
  app.test.ts        # API のテスト
  todoStore.test.ts  # ストアの単体テスト
  validation.test.ts # バリデーションの単体テスト
```
