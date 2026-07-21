# 上海佘山周末队成绩档案

这是上海佘山周末队的历史成绩查询站点。站点从 `data/scores.json` 读取已导入的赛事记录，使用 Vinext 构建，并按 OpenAI Sites 工作流发布。

## 前置条件

- Node.js `>=22.13.0`

## 常用命令

- `npm run dev`：启动本地开发服务器。
- `npm run import:scores -- "C:\Users\olive\Desktop\score"`：导入成绩工作簿并重写数据与导入报告。
- `npm run audit:scores`：核对已提交档案的历史覆盖、最新赛事、公开名次、空成绩和问题来源。
- `npm test`：运行类型检查和全部合同测试。
- `npm run build`：生成 Vinext 生产构建输出。

## 每月更新

1. 将新的 `.xls` 或 `.xlsx` 成绩表放入 `C:\Users\olive\Desktop\score`。
2. 在本站目录运行 `npm run import:scores -- "C:\Users\olive\Desktop\score"`。
3. 查看 `data/import-report.md`，补全所有“地点未标明”项目并处理解析失败或重复赛事。
4. 运行 `npm test` 与 `npm run build`。
5. 验证通过后重新发布。

导入后可额外运行 `npm run audit:scores`，获得固定历史基线的简短审计结果。新增且已核对的赛事会有意改变该基线；此时须先更新审计期望值和对应测试，再重新运行完整验证。
