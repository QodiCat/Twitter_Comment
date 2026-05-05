const MENU_ID = "twitter-smart-comment-generate";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "智能评论：生成候选",
    contexts: ["selection"],
    documentUrlPatterns: ["https://x.com/*", "https://twitter.com/*"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab?.id) return;
  chrome.tabs.sendMessage(tab.id, {
    type: "SMART_COMMENT_FROM_SELECTION",
    payload: {
      text: info.selectionText || ""
    }
  });
});
