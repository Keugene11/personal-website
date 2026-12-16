// Shared by server (persistence) and browser (live view): folds stream events into one assistant message.
export function newAssistant() {
  return { role: "assistant", blocks: [], meta: null, running: true };
}

export function apply(msg, ev) {
  const last = msg.blocks[msg.blocks.length - 1];
  switch (ev.t) {
    case "block":
      if (ev.kind === "text" || ev.kind === "thinking") msg.blocks.push({ type: ev.kind, text: "" });
      break;
    case "text":
    case "thinking":
      if (last && last.type === ev.t) last.text += ev.d;
      else msg.blocks.push({ type: ev.t, text: ev.d });
      break;
    case "tool":
      if (!msg.blocks.some((b) => b.type === "tool" && b.id === ev.id))
        msg.blocks.push({ type: "tool", id: ev.id, name: ev.name, input: null, result: null, isError: false });
      break;
    case "toolInput": {
      const b = msg.blocks.find((b) => b.type === "tool" && b.id === ev.id);
      if (b) b.input = ev.input;
      else msg.blocks.push({ type: "tool", id: ev.id, name: ev.name, input: ev.input, result: null, isError: false });
      break;
    }
    case "toolResult": {
      const b = msg.blocks.find((b) => b.type === "tool" && b.id === ev.id);
      if (b) { b.result = ev.content; b.isError = !!ev.isError; }
      break;
    }
    case "inject":
      msg.blocks.push({ type: "inject", text: ev.text });
      break;
    case "error":
      msg.blocks.push({ type: "error", text: ev.message });
      break;
    case "done":
      msg.meta = ev.meta;
      msg.running = false;
      break;
  }
  return msg;
}
