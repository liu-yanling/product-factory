# THIRD-PARTY

本仓库参考了两个开源项目的规则与方法，并摘录了少量规则文本。两者均为 MIT 许可，以下保留原始版权声明。

**没有复制任何源代码。** 我们的运行时、流水线、界面全部自己实现（Node，零依赖）。

| 项目 | 许可 | 版权 | 参考的 commit |
| --- | --- | --- | --- |
| [hubooooooo/agent-workshop](https://github.com/hubooooooo/agent-workshop) | MIT | Copyright (c) 2024 Hubo | `020c09bf0`（2026-11-23） |
| [hubooooooo/idea-to-launch-kit](https://github.com/hubooooooo/idea-to-launch-kit) | MIT | Copyright (c) 2025 hubooooooo | `eaaeb0662`（2026-11-18） |

## 我们具体用了什么、用在哪

| 我们这里 | 来自 | 原文位置 | 性质 |
| --- | --- | --- | --- |
| `server/prompts.js` 的 `CLARIFY_SYSTEM`：8 个提问维度（goal / user / loop / external / knowledge / redline / failure / metric） | agent-workshop | `BLUEPRINT.md` 第三节「PRD 分析模板（先问清这 8 个问题）」 | 改写为维度名，并加了「按品类挑 3–5 个」的选题规则 |
| `server/prompts.js` 的 `PLAN_SYSTEM`：机制检查清单 6 条 | agent-workshop | `BLUEPRINT.md` 第四节「架构决策映射表」 | 从 16 行里挑了 6 条与页面形态相关的，改写成「必须落到页面上」 |
| `server/prompts.js` 的 `SCREEN_SYSTEM` / `QUALITY`：从最少组件起步、不要为完整而选 | agent-workshop | `BLUEPRINT.md` 第四节末「选型原则」 | 原则性参考，措辞为我们自己的 |
| `server/quality.js`：`stack-leak`、`secret-leak`、`danger-no-confirm` 三条规则 | idea-to-launch-kit | `AGENTS.md` 第 2 节「强制底线」第 1、3、5 条 | 转成可执行的质检规则 |
| `server/handoff.js` 的 `04-验收清单.md`：六项脚本判定 | idea-to-launch-kit | `verify.sh` 汇总段（mock 测试 / 密钥排除 / 重启恢复 / 前端构建 / 文件齐全 / 真模型冒烟） | 改写成给外包/编码 AI 的勾选清单 |
| `server/kit.js`、`server/handoff.js`：写入 `projects/<产品名>/docs/{PRD,设计参考}` | idea-to-launch-kit | `AGENTS.md` 第 9 节「目录约定」、`README.md` 的阶段说明 | 只按它的目录约定写文件，不复制代码 |
| `server/prompts.js` 的「先问清、再动手」推导顺序 | agent-workshop | `BLUEPRINT.md` 第二节「五步 SOP」 | 原则性参考 |

## 未使用的部分

以下内容仍在原仓库，**没有**进入本仓库（需要时请直接安装原项目）：

- agent-workshop 的 Python 引擎（`blueprint/`）、17 个组件参考实现（`s01`–`s17`）、网页版/桌面版
- idea-to-launch-kit 的 `kit.sh`、三份技术手册、参考代码、插件
- 两边的提示词全文、示例输出、测试题库

## 许可证全文

### agent-workshop

```
MIT License

Copyright (c) 2024 Hubo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### idea-to-launch-kit

```
MIT License

Copyright (c) 2025 hubooooooo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
