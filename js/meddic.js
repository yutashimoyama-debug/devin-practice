// 議事録テキストから MEDDIC を抽出するルールベースのエンジン（ブラウザ / Node 共通）
(function (root) {
  const TITLES = "代表取締役|副社長|社長|専務|常務|取締役|執行役員|役員|本部長|事業部長|部長|課長|室長|マネージャー|リーダー|CEO|CTO|CIO|CFO|COO|CISO|VP";
  const EB_TITLES = /(代表取締役|副社長|社長|専務|常務|取締役|執行役員|役員|本部長|事業部長|CEO|CTO|CIO|CFO|COO|VP)/;

  const ELEMENTS = [
    {
      key: "M", name: "Metrics", ja: "定量効果",
      desc: "顧客が得る効果を数字で語れているか",
      keywords: ["削減", "短縮", "向上", "改善", "ROI", "効果", "KPI", "生産性", "倍", "工数", "人月", "%", "％", "時間/", "時間を", "目標"],
      specific: s => /\d|[一二三四五六七八九十百千万億]割|半分|半減/.test(s),
      gapTask: "定量効果（削減工数・コスト）を顧客と数字で合意する",
      question: "導入で何時間・いくらのインパクトがあれば成功と言えますか？"
    },
    {
      key: "E", name: "Economic Buyer", ja: "経済的決裁者",
      desc: "予算と最終決定権を持つ人物を特定できているか",
      keywords: ["決裁", "予算権限", "最終判断", "最終決定", "決定権", "財布", "予算を握", "予算を持", "承認者"],
      specific: s => EB_TITLES.test(s),
      gapTask: "経済的決裁者を特定し、面談を設定する",
      question: "最終的に予算を承認されるのはどなたですか？"
    },
    {
      key: "D1", name: "Decision Criteria", ja: "判断基準",
      desc: "何を基準に選ぶのかが明確か",
      keywords: ["基準", "要件", "重視", "必須", "条件", "評価軸", "比較", "セキュリティ", "SOC", "ISMS", "連携", "精度", "サポート", "オンプレ", "データ", "学習"],
      specific: s => /必須|基準|要件|重視|条件/.test(s),
      gapTask: "評価基準（セキュリティ・連携・精度など）をリスト化して合意する",
      question: "製品を比較する際、何を一番重視されますか？"
    },
    {
      key: "D2", name: "Decision Process", ja: "決定プロセス",
      desc: "誰が・いつ・どの順番で決めるか見えているか",
      keywords: ["稟議", "承認フロー", "プロセス", "PoC", "POC", "トライアル", "検証", "契約", "導入時期", "委員会", "経営会議", "取締役会", "法務", "調達", "購買", "スケジュール", "ステップ", "本番導入"],
      specific: s => /\d{1,2}\/\d{1,2}|\d{1,2}月|来期|今期|Q[1-4]|上期|下期|週間|ヶ月|か月/.test(s),
      gapTask: "稟議〜契約までの決定プロセスと日程を確認する",
      question: "PoC から契約まで、どのようなステップと日程で進みますか？"
    },
    {
      key: "I", name: "Identify Pain", ja: "課題の特定",
      desc: "顧客の痛み（放置すると困ること）を掴めているか",
      keywords: ["課題", "困っ", "負担", "遅れ", "不足", "人手", "属人", "残業", "ボトルネック", "追いつかない", "かかっている", "滞留", "溜まって", "疲弊", "離職", "痛み", "問題"],
      specific: s => /\d|件|ヶ月|か月|人/.test(s),
      gapTask: "業務課題と、放置した場合の影響を深掘りする",
      question: "この課題を放置すると、半年後に何が起きますか？"
    },
    {
      key: "C", name: "Champion", ja: "社内推進者",
      desc: "社内で売ってくれる味方がいるか",
      keywords: ["推進", "前向き", "旗振り", "社内で説明", "社内を説得", "味方", "熱心", "推して", "協力的", "積極的", "期待している", "ぜひ", "巻き込"],
      specific: s => new RegExp(`(${TITLES})|さん|氏`).test(s),
      gapTask: "チャンピオン候補と 1on1 を設定し、社内説明資料を一緒に作る",
      question: "社内でこのプロジェクトを推進してくださるのはどなたですか？"
    }
  ];

  const ACTION_WORDS = ["までに", "送付", "送る", "提出", "共有", "調整", "設定", "準備", "依頼", "TODO", "ToDo", "宿題", "フォロー", "手配", "作成", "実施する", "対応する", "連絡する"];
  const DUE_PATTERN = /(\d{1,2})\/(\d{1,2})|(\d{1,2})月(\d{1,2})日|明後日|明日|今週中|来週|今月中|月末|来月/;

  function splitSentences(text) {
    return text
      .split(/[\n。！？!?]+/)
      .map(s => s.replace(/^(?:\s*(?:[・\-*●○■□◆◇>]+|\d+[.)）]|[(（]\d+[)）]))+\s*/, "").trim())
      .filter(s => s.length > 1);
  }

  function extractPeople(sentence) {
    const people = new Set();
    const nameTitle = new RegExp(`([一-龯々]{1,4})\s?(${TITLES})`, "g");
    const nameParenTitle = new RegExp(`([一-龯々]{1,4})(?:さん|様|氏)?[（(]([^）)]*?(?:${TITLES}))[）)]`, "g");
    const titleNoName = new RegExp(`(${TITLES})の([一-龯々]{1,4}?)(?:さん|様|氏)`, "g");
    for (const m of sentence.matchAll(nameParenTitle)) people.add(`${m[1]}（${m[2]}）`);
    for (const m of sentence.matchAll(titleNoName)) people.add(`${m[2]}（${m[1]}）`);
    if (people.size === 0) for (const m of sentence.matchAll(nameTitle)) people.add(`${m[1]}（${m[2]}）`);
    if (people.size === 0) for (const m of sentence.matchAll(/([一-龯々]{1,4})(?:さん|様|氏)/g)) people.add(m[1] + "さん");
    return [...people];
  }

  function parseDue(sentence, base) {
    const now = base ? new Date(base) : new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const m = sentence.match(DUE_PATTERN);
    if (!m) return null;
    const fmt = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    const md = (mo, da) => {
      const t = new Date(d.getFullYear(), mo - 1, da);
      if (t < d) t.setFullYear(t.getFullYear() + 1);
      return t;
    };
    if (m[1]) return fmt(md(+m[1], +m[2]));
    if (m[3]) return fmt(md(+m[3], +m[4]));
    const add = n => { const t = new Date(d); t.setDate(t.getDate() + n); return t; };
    switch (m[0]) {
      case "明日": return fmt(add(1));
      case "明後日": return fmt(add(2));
      case "今週中": return fmt(add((5 - d.getDay() + 7) % 7));
      case "来週": return fmt(add(7));
      case "今月中":
      case "月末": return fmt(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      case "来月": return fmt(new Date(d.getFullYear(), d.getMonth() + 1, 15));
    }
    return null;
  }

  function stripSpeaker(s) {
    return s.replace(/^[^：:]{1,20}[：:]\s*/, "");
  }

  function analyze(text, options) {
    const base = options && options.today;
    const sentences = splitSentences(text);
    const isMeta = s => /^(参加者|出席者|日時|場所|【)/.test(s);
    const isAction = s => ACTION_WORDS.some(w => s.includes(w));
    const facts = sentences.filter(s => !isMeta(s) && !isAction(s));
    const elements = ELEMENTS.map(el => {
      const evidence = facts.filter(s => el.keywords.some(k => s.includes(k)));
      const hasSpecific = evidence.some(el.specific);
      const status = evidence.length === 0 ? "missing" : hasSpecific ? "confirmed" : "partial";
      const found = [...new Set(evidence.flatMap(extractPeople))];
      const people = found.filter(p => !(p.endsWith("さん") && found.some(o => o.startsWith(p.slice(0, -2) + "（"))));
      return {
        key: el.key, name: el.name, ja: el.ja, desc: el.desc,
        evidence, people, status,
        score: status === "confirmed" ? 2 : status === "partial" ? 1 : 0,
        gapTask: el.gapTask, question: el.question
      };
    });
    const total = elements.reduce((a, e) => a + e.score, 0);
    const score = Math.round((total / (ELEMENTS.length * 2)) * 100);

    const actions = sentences
      .filter(s => !isMeta(s) && isAction(s))
      .map(s => ({ title: stripSpeaker(s), due: parseDue(s, base), source: "議事録" }));
    const gaps = elements
      .filter(e => e.status !== "confirmed")
      .map(e => ({ title: `[${e.name}] ${e.gapTask}`, due: null, source: "MEDDICギャップ", element: e.key }));

    return { elements, score, forecast: forecast(score), actions, gaps, sentenceCount: sentences.length };
  }

  function forecast(score) {
    if (score >= 85) return { label: "Commit", color: "#16a34a", note: "今期着地を約束できる水準" };
    if (score >= 60) return { label: "Best Case", color: "#2563eb", note: "ギャップを埋めれば Commit 可能" };
    if (score >= 30) return { label: "Pipeline", color: "#d97706", note: "要深掘り。次回商談で確認を" };
    return { label: "Early", color: "#6b7280", note: "情報がまだ不足しています" };
  }

  const api = { analyze, splitSentences, extractPeople, parseDue, forecast, ELEMENTS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MEDDIC = api;
})(typeof window !== "undefined" ? window : globalThis);
