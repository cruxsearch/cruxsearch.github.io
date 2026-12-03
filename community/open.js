"use strict";

const wechatGroup = document.getElementById("wechat-group");
wechatGroup.hidden = false;
wechatGroup.addEventListener("click", () => {
  // Ordinary link crawlers don't open buttons. The fragment stays in the browser.
  window.open("community/#716958cc8d87401d87669b8f0de0f6201b8e37bd72fa976d79192e649a8a5bf7", "_blank", "noopener,noreferrer");
});
