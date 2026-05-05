# Twitter 智能评论插件（Chrome/Edge）

## 已实现功能
- 在 X(Twitter) 推文操作区域注入“智能评论”按钮。
- 点击后抓取当前推文文本（含可选转推上下文拼接），调用 LLM 生成 3-5 条候选评论。
- 弹层展示候选，点击候选可一键填入当前回复输入框（可继续手动编辑）。
- 提供设置页：
  - `API Base URL`
  - `API Key`
  - `模型名`
  - 候选数量（3-5）
  - 多套 Prompt 模板的新建/保存/删除/切换
- 提供右键菜单：选中文字后可直接唤起“智能评论：生成候选”。

## 使用方式
1. 打开 Chrome/Edge 扩展管理页（`chrome://extensions` / `edge://extensions`）。
2. 打开“开发者模式”。
3. 选择“加载已解压的扩展程序”，指向当前目录：
   - `c:\Users\Qodi\Desktop\Code_new\mine\Twitter_Comment`
4. 进入插件“详情”页，点击“扩展程序选项”，填写 API 信息并保存。
5. 打开 `https://x.com`，在任意推文下点击“智能评论”进行生成并填充。

## 注意
- 本版本按 OpenAI 兼容接口调用 `POST /chat/completions`。
- API Key 仅存储在浏览器本地 `chrome.storage.sync`，不会上传到自建服务端。
- Twitter/X DOM 可能变化，若按钮未出现可刷新页面或后续增强选择器容错策略。
