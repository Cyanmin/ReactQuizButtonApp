# ReactQuizButton アーキテクチャ (スクラッチ開発案)

## 1. ゴールと設計方針
- 既存コードへ依存せず、リアルタイム早押し体験をゼロから再構築する。
- クリーンな責務分離 (Transport / Domain / UI) により、保守・拡張が容易な構造にする。
- 同時接続が数十〜数百のイベント用途でも安定稼働できるよう、ステート管理と監視を意識する。
- 初期リリースはオンメモリ運用としつつ、スケール時に Redis などへ移行できる余白を残す。

## 2. 全体像
```
root /
├─ apps/
│  ├─ api/            # Fastify + ws バックエンド
│  └─ web/            # React 18 + Vite フロントエンド
├─ packages/
│  ├─ domain/         # 早押しドメインロジック (状態遷移/型)
│  ├─ transport/      # WebSocket メッセージ schema & client SDK
│  └─ config/         # 共通設定ローダー
├─ infra/             # CDK or Terraform (ECS/Fargate + ALB + CloudFront)
└─ docs/ReactQuizButton.md
```
- Monorepo を npm workspaces で管理。`packages/domain` を中心に API/フロント双方が同じ型とロジックを共有。
- CI/CD (GitHub Actions) で `lint -> test -> build -> deploy` を直列実行。`apps/web` は静的ビルドして S3/CloudFront、`apps/api` は Fargate にデプロイ。

## 3. 技術選定
| レイヤー | 採用候補 | ねらい |
| --- | --- | --- |
| バックエンド | Fastify + ws + TypeScript | 軽量でプラグイン拡張が簡単、HTTP/WS を単一プロセスで提供。
| ドメイン | Zustand/Immer 風の純関数 | ルームステートをテストしやすい純粋ロジックに分離。
| フロント | React 18, Vite, TypeScript | HMR が速く、状態駆動 UI に最適。
| スタイリング | Tailwind CSS + Radix UI | デザインシステムを素早く構築。
| 状態管理 | React Query (REST 用) + Zustand (WS 用) | 通信種別ごとに責務を切り分け。
| テスト | Vitest, Testing Library, Playwright, MSW | フロント/バック統合テストを自動化。
| モニタリング | OpenTelemetry + Grafana Cloud (任意) | レイテンシを可視化。

## 4. バックエンド構成 (apps/api)
```
apps/api/src/
├─ main.ts            # Fastify 起動
├─ http/
│   └─ health.ts      # /health etc
├─ ws/
│   ├─ server.ts      # WebSocket サーバー設定
│   ├─ handlers.ts    # 受信イベント -> domain reducer
│   └─ messages.ts    # zod schema
├─ rooms/
│   ├─ manager.ts     # room registry + cleanup
│   └─ state-store.ts # インメモリ or Redis 実装
├─ services/
│   ├─ audio.ts       # (将来) 効果音トリガー web hook
│   └─ metrics.ts     # Prometheus export
└─ config/index.ts
```
- `RoomManager` が Map/Redis でルームステートを保持し、一定時間無通信で破棄。
- WebSocket メッセージは zod schema でバリデーションし、`packages/domain` の reducer へ渡す。
- HTTP では参加者一覧や履歴の fetch API を REST で提供し、SSR など将来用途に備える。
- `state-store.ts` に Strategy Pattern を適用し、`InMemoryStore` -> `RedisStore` へ差し替え可能。

## 5. ドメインロジック共有 (packages/domain)
- `createRoomState`, `addPress`, `startRound`, `markCorrect`, `markIncorrect`, `applyPenaltyTick` 等を純関数で定義。
- すべて不変更新 (Immer) で実装し、副作用は発生させない。
- Reducer は `type DomainEvent = { type: 'ROUND_STARTED' | 'PRESS' | ... }` を入力に次状態を返す。
- Jest/Vitest でドメイン単体テストを充実させ、UI/Transport 差し替え時も安全。

## 6. フロントエンド構成 (apps/web)
```
apps/web/src/
├─ main.tsx
├─ App.tsx
├─ hooks/
│   ├─ useQuizSocket.ts      # WebSocket 管理
│   ├─ useBuzzerInput.ts     # Space/Pointer 入力統合
│   └─ usePenaltyTimer.ts
├─ stores/
│   └─ quizStore.ts          # Zustand store (domain state + UI flags)
├─ components/
│   ├─ JoinForm/
│   ├─ StatusPanel/
│   ├─ BuzzerButton/
│   ├─ HostControls/
│   ├─ QueueTable/
│   ├─ Scoreboard/
│   └─ HistoryPanel/
├─ features/
│   └─ host-tools/...
├─ styles/
│   └─ globals.css
└─ config/runtime.ts
```
- `useQuizSocket` は `transport` パッケージの `createClient(wsUrl)` を利用し、受信イベントを Zustand store へ dispatch。
- UI は役割(role) に応じてレンダリングを分岐し、アクセシビリティ (ARIA, キーボード操作) を確保。
- 効果音は `useAudio` フックで集中管理。ミュート状態を store に保持し、全コンポーネントで参照。

## 7. メッセージ設計 (packages/transport)
```ts
const JoinRequest = z.object({
  type: z.literal('join'),
  roomId: z.string().max(12),
  name: z.string().max(20),
  role: z.enum(['host', 'player']),
});
const ServerState = z.object({
  type: z.literal('state'),
  room: z.object({ number: z.number(), status: z.enum(['idle','active','completed']) }),
  queue: z.array(QueueEntry),
  participants: z.array(Participant),
  scoreboard: z.array(ScoreRow),
  penalties: z.array(Penalty),
});
```
- 送受信イベントをすべて schema 化し、`packages/transport` で `type ClientMessage = z.infer<typeof JoinRequest> | ...` の union を生成。
- バックエンドは schema で parse 後に reducer を呼び、フロントは schema を用いて type-safe にハンドリング。

## 8. データモデル
- `RoomState`: `roomId`, `round`, `queue`, `history`, `scoreboard`, `penalties`, `participants`。
- `QueueEntry`: `entryId`, `playerId`, `name`, `delayMs`, `status`, `pointsAwarded`, `penaltyUntil`。
- `History`: 直近 N 件 (デフォ 20) を保持し、host UI にのみ送信。
- `Penalty`: `playerId`, `unlockAt`。
- すべて `packages/domain/src/types.ts` にて export。

## 9. 環境変数と設定 (packages/config)
| 変数 | 用途 | デフォルト |
| --- | --- | --- |
| `PORT` | API/WS ポート | 3000 |
| `PUBLIC_ORIGINS` | CORS/WebSocket 許可リスト | 空 (制限なし) |
| `ROOM_TTL_SECONDS` | 無通信でルーム破棄までの秒数 | 1800 |
| `DEFAULT_POINTS` | 正解時の初期得点 | 10 |
| `PENALTY_SECONDS` | 不正解ロック時間 | 10 |
| `REDIS_URL` | ストア切替時に使用 | undefined |
- `packages/config` で dotenv + zod により型付き設定を提供。

## 10. インフラとデプロイ
- **API**: AWS Fargate (2 x t3.small)。ALB 経由で HTTP/WS を提供。オートスケール条件は CPU 50% or コネクション数。
- **Web**: Vite ビルド成果物を S3 に配置し、CloudFront で HTTPS 配信。`/config.json` に環境別エンドポイント情報を注入。
- **CI/CD**: GitHub Actions
  1. `npm ci`
  2. `npm run lint` (eslint + tsc --noEmit)
  3. `npm run test` (Vitest + domain tests)
  4. `npm run build --workspaces`
  5. `aws-actions/amazon-ecs-deploy` で API 更新 / `aws s3 sync` で Web 反映
- **監視**: CloudWatch Logs + Prometheus メトリクス (接続数、メッセージ秒間数、ラウンド完了数)。

## 11. 開発フロー
1. `npm install` -> workspaces が apps/packages すべてセットアップ。
2. `npm run dev --workspace=apps/api` で Fastify サーバー起動。`npm run dev --workspace=apps/web` は Vite HMR。
3. `npm run storybook --workspace=apps/web` で UI パーツを単体開発。
4. `npm run test --workspaces` で domain/transport/web/api すべてを一括テスト。
5. `npm run lint:fix` でコード規約を統一 (eslint + prettier + stylelint)。

## 12. 段階的拡張余地
- ルーム/プレイヤー永続化のために DynamoDB (PK: roomId) を導入し、履歴や統計を蓄積。
- 司会者専用のモバイルコントローラや OBS 用オーバーレイを React とは別の SPA として `apps/host-console` に追加。
- WebRTC DataChannel 版への派生 (P2P) を `packages/domain` の同ロジックで再利用可能。

このアーキテクチャに従えば、売部コードに依存せず理解しやすい構成でリアルタイム早押しアプリを一から構築できる。
