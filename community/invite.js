"use strict";

async function showInvite() {
  const token = location.hash.slice(1);
  if (!/^[0-9a-f]{64}$/.test(token)) return;

  const instruction = document.getElementById("instruction");
  const status = document.getElementById("status");
  const expiry = document.querySelector("time").dateTime;
  if (Date.now() >= Date.parse(expiry)) {
    instruction.textContent = "本期入群二维码已过期";
    status.textContent = "请稍后从项目主页查看新的邀请。";
    return;
  }

  instruction.textContent = "用微信扫一扫，或长按二维码识别入群";
  status.textContent = "正在加载邀请…";
  try {
    const keyBytes = Uint8Array.from(token.match(/../g), byte => parseInt(byte, 16));
    const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
    const response = await fetch("invite.bin", { cache: "no-store" });
    if (!response.ok) throw new Error("Invite unavailable");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const png = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, key, bytes.subarray(12));
    const qr = document.getElementById("qr");
    qr.src = URL.createObjectURL(new Blob([png], { type: "image/png" }));
    await qr.decode();
    document.getElementById("invite").hidden = false;
    status.textContent = "";
  } catch {
    instruction.textContent = "暂时无法显示二维码";
    status.textContent = "请返回项目主页，重新打开 WeChat Group。";
  }
}

showInvite();
