# invoice-to-sheets

Gmail から支払・請求・領収書メールを検索し、支払情報を Google スプレッドシートへ一覧化する Google Apps Script MVP です。

## できること

- Gmail の検索クエリで対象メールを取得
- 金額、通貨、支払日、送信元、件名、受信日時を抽出
- Google スプレッドシートに追記
- Gmail Message ID による重複登録防止
- スプレッドシートのメニューから手動実行
- 時間主導トリガーによる定期実行

## ファイル構成

```text
apps-script/
  Code.gs
  appsscript.json
docs/
  setup.md
```

## 最短セットアップ

1. Google スプレッドシートを新規作成します。
2. メニューから `拡張機能` > `Apps Script` を開きます。
3. `apps-script/Code.gs` の内容を Apps Script エディタの `Code.gs` に貼り付けます。
4. `apps-script/appsscript.json` の内容を Apps Script エディタの `appsscript.json` に貼り付けます。
5. `setupInvoiceToSheets()` を実行して初期化します。
6. `importPaymentsFromGmail()` を実行します。

詳しい手順は [docs/setup.md](docs/setup.md) を参照してください。

## Gmail 検索クエリ

初期値は次のような支払系メールを対象にします。

```text
newer_than:90d (領収書 OR 支払い OR 支払 OR 請求 OR 購入 OR 注文 OR receipt OR invoice OR payment OR paid)
```

変更する場合は Apps Script の `setPaymentMailQuery()` を実行してください。

## 注意

この MVP はメール本文を正規表現で解析します。Amazon、Stripe、カード会社、SaaS などメール形式が多い場合は、送信元ごとの抽出ルールや AI による構造化抽出を追加すると精度を上げられます。
