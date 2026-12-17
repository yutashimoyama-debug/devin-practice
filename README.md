# Deal Copilot — 議事録から MEDDIC を自動生成

商談の議事録を貼るだけで **MEDDIC が埋まり、次のアクションがタスク化され、マネージャーがパイプラインを一目で把握できる** デモ用 Web アプリです。

- **商談分析**：議事録から Metrics / Economic Buyer / Decision Criteria / Decision Process / Identify Pain / Champion を抽出し、充足率とフォーキャスト（Commit / Best Case / Pipeline / Early）を判定。足りない要素は「次回聞くべき質問」として提示。
- **タスク**：議事録の「〜までに送付する」等を期限付きタスクに、MEDDIC のギャップを確認タスクに自動変換。ギャップが埋まると自動完了。カンバン（ドラッグ＆ドロップ対応）。
- **マネージャー**：パイプライン総額・Commit 金額・平均充足率・期限切れタスク、商談ごとの MEDDIC 信号、Slack 用週次レポートのコピー。

## 起動

ビルド不要の静的サイトです。

```bash
python -m http.server 8080   # → http://localhost:8080
```

`index.html` を直接ブラウザで開いても動きます。データはブラウザの localStorage にのみ保存され、外部送信はありません。右上「デモをリセット」で初期状態に戻ります。

## テスト

```bash
node tests/meddic.test.js
```

## 構成

| ファイル | 役割 |
| --- | --- |
| `js/meddic.js` | 議事録 → MEDDIC / アクション抽出エンジン（ルールベース、ブラウザ・Node 共通） |
| `js/app.js` | UI・タスク管理・マネージャー画面・演出 |
| `js/samples.js` | デモ用サンプル議事録とシード商談 |
| `docs/DEMO.md` | 面接デモの台本と Devin / Factory 比較のトークポイント |
