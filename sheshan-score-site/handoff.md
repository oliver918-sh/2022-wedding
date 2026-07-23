# 上海佘山周末队成绩网页交接

## 已上线网址

- 正式网址：https://scores.yayitech.com
- Sites 原生网址：https://sheshan-weekend-scores.oliver918-tw.chatgpt.site
- 访问方式：公开，任何持有网址的人都可以浏览，无需登录。
- Sites 项目 ID：`appgprj_6a6023bfb8988191ac693e1774fc6871`
- 当前版本：Version 1
- 对应源码提交：`43e419908453ea1ee30356baeac491b2c2cc1b4e`
- 部署 ID：`appgdep_6a6025a7ce9c8191b8e2c8209f50dd1c`

## Yayitech 生产网址与域名结构

- 总入口：https://www.yayitech.com
- 佘山成绩：https://scores.yayitech.com
- 九州旅行：https://kyushu.yayitech.com
- 三个网址均使用公开 HTTPS；`www`、`scores`、`kyushu` 均为 CNAME，目标为 `custom-domains.chatgpt.site`。
- 根域名 `yayitech.com` 保留现有旅行项目绑定；总入口固定使用 `www.yayitech.com`，避免与根域名职责混淆。

总入口 Sites 元数据：

- 项目 ID：`appgprj_6a604c9bafd4819193df4f4bc07a2753`
- Sites 原生网址：https://yayitech-site-hub.oliver918-tw.chatgpt.site
- 当前版本：Version 1
- 对应源码提交：`7b5baa63054c6b27e6d335d399828ea0554f7da1`
- 部署 ID：`appgdep_6a604e6219f481918a6b9664c8812fe7`
- `www.yayitech.com` 自定义域名 ID：`appgdom_6a604ed0feb481919c0c5151cceef93d`

以后新增项目时，分配新的语义化子域名，并在总入口新增一张永久项目卡片；不要复用或替换现有项目的子域名。

## 当前数据与规则

- 已导入 2011–2026 年共 4,267 条成绩。
- 最近赛事为 2026-06-17，地点为东庄园景，共显示 20 位队友。
- 页面栏目：年份、月份、人名、成绩、地点。
- 查询条件：年份、月份、人名、地点。
- 空白成绩保持空白，表示未参加；原表明确写“未完成”时显示“未完成”。
- 排名只显示第 1–5 名，其他名次不显示。
- 地点优先从成绩表左上角的“日期＋地点”或“地点＋日期”读取；无法确认时显示“未标明”，不会猜测。
- 当前导入报告共有 557 条审计事项：84 条缺少地点、3 条解析错误、461 条重复记录、9 条日期不一致。详见 `data/import-report.md`。

## 每月加入新成绩

1. 将新的 `.xls` 或 `.xlsx` 文件放入 `C:\Users\olive\Desktop\score`。
2. 在项目目录运行：

```powershell
npm run import:scores -- "C:\Users\olive\Desktop\score"
npm run audit:scores
npm test
npm run build
```

3. 查看 `data/import-report.md`，逐项核对缺少地点、解析失败、重复记录和日期不一致。
4. 确认新月份无误后，更新审计脚本中锁定的最新赛事期望值，再重新运行全部验证。
5. 提交源码，重新打包并发布新的 Sites 版本；复用 `.openai/hosting.json` 中的 `project_id`，不要再次创建站点。

## 重要文件

- `scripts/import-scores.ts`：批量读取成绩表、去重并生成数据。
- `scripts/score-parser.ts`：解析左上角日期与地点、成绩和前五名；会拒绝不存在的公历日期。
- `scripts/audit-scores.ts`：检查历史覆盖、最新赛事、空成绩和问题报告。
- `data/scores.json`：网页使用的生成数据。
- `data/import-report.md`：每次导入的完整问题清单与来源文件名。
- `public/team.jpg`：页面团队照片。

## 验证基线

2026-07-22 发布前验证结果：

- TypeScript 检查通过。
- 37/37 项测试通过。
- 数据审计通过：4,267 条记录、16 个年份、1,792 条空白成绩。
- Vinext 生产构建成功。

## 已知事项

- 网站使用全球 HTTPS 托管并已设为公开；仍建议分别请一位中国大陆和一位海外队友用实际网络打开确认当地线路体验。
- 历史资料中的 84 场缺少地点会在页面显示“未标明”，来源文件已列在导入报告中。
- 原始成绩表不存入代码仓库，继续以桌面 `score` 文件夹作为导入来源。

## DNS 收尾事项（2026-07-22）

- `www.yayitech.com` 已完成转移到总入口项目；Sites 状态、服务商状态和 SSL 状态均为 `active`。
- 新网 DNS 目前仍同时保留新旧两组验证 TXT。日后清理时，只删除以下旧值：
  - `openai-site-verification=DFg7Xbhl9Blh_G5JiXzxGMASUmXvipA3G25Wqm4BsW4`
  - `51b5a4f9-b2ed-4430-9b93-2a5e30a4f270`
- 必须保留新的 TXT 值、`www` CNAME，以及根域名、`scores`、`kyushu` 的全部记录。

## 腾讯 EdgeOne 迁移（2026-07-22 晚）

为解决 `custom-domains.chatgpt.site` 在中国大陆无法访问的问题，三个网站已复制到腾讯云 EdgeOne Pages，项目均选择「全球可用区（含中国大陆）」并部署成功：

- `yayitech-hub`：总入口
- `sheshan-scores`：成绩网站
- `kyushu-golf`：九州旅行网站

新网 CNAME 已切换为：

- `www.yayitech.com` → `www.yayitech.com.pages.dnsoe6.com`
- `scores.yayitech.com` → `scores.yayitech.com.pages.dnsoe6.com`
- `kyushu.yayitech.com` → `kyushu.yayitech.com.pages.dnsoe5.com`

2026-07-22 晚已从新网权威 DNS、腾讯 DNS `119.29.29.29` 和阿里 DNS `223.5.5.5` 验证以上三条解析全部生效。三个域名均选择 EdgeOne 免费证书；需要继续确认签发完成、HTTPS 正常，以及中国大陆实际网络可访问。

2026-07-23 最终复查：三个域名在腾讯 DNS 与阿里 DNS 仍全部指向上述 EdgeOne CNAME；绕过本机代理后直接进行 HTTPS 请求，三个网址均返回 HTTP 200，系统证书验证通过。总入口标题与两个永久链接正确，成绩页标题、最近成绩与团队照片正确，九州页标题、行程内容与主视觉图片正确。迁移验证完成。

用于再次上传的静态包保存在：

- `C:\Users\olive\Documents\Workspace\edgeone-upload\yayitech-hub.zip`
- `C:\Users\olive\Documents\Workspace\edgeone-upload\sheshan-scores.zip`
- `C:\Users\olive\Documents\Workspace\edgeone-upload\kyushu-golf.zip`
