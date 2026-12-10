import { focusThreadComposerOnceDrawn, registerComposerFocus } from "app-source/conversation/useComments";

// The deferred composer focus against a real document: a request made from a control, then the box drawn later.
const box = (id: string) => document.getElementById(id) as HTMLElement;
const draw = (threadId: string) => {
  const area = document.createElement("textarea");
  area.id = `box-${threadId}`;
  area.style.cssText = "display:block;height:40px;width:300px";
  document.body.append(area);
  registerComposerFocus(threadId, () => area.focus());
};
Object.assign(window, { harness: { ask: focusThreadComposerOnceDrawn, box, draw } });
document.body.innerHTML =
  '<button id="asked" style="height:30px">Add comment</button><textarea id="channel" style="display:block;height:40px;width:300px"></textarea><div id="column"><button id="folded" style="height:30px">Comment</button></div>';
