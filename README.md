# ReactQuizButton - 開発用モノレポスキャフォールド

このリポジトリは簡易スキャフォールドを用意しています。主なコマンド:

- 依存インストール:
```
npm install
```
- 開発サーバを起動 (api と web を同時起動するには `dev`):
```
npm run dev:api   # apps/api を起動 (Fastify + ws)
npm run dev:web   # apps/web を起動 (Vite)
npm run dev       # 両方を concurrently で起動
```
- テスト:
```
npm test
```

作成した主要ファイル:
- [package.json](package.json)
- [apps/api/src/main.ts](apps/api/src/main.ts)
- [apps/web/src/App.tsx](apps/web/src/App.tsx)
- [packages/domain/src/reducer.ts](packages/domain/src/reducer.ts)

次の作業を希望する場合は教えてください: 依存をインストールして起動する、CI 設定、Redis ストアの追加など。