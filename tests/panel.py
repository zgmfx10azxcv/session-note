"""Exercise the shipped panel with a local MCP server and a synthetic desktop host."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from uuid import uuid4

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "plugins/thread-notes"
HOST = """
<style>body{margin:0}iframe{width:100vw;height:100vh;border:0;display:block}</style>
<script>
window.gates = {};
window.writes = 0;
window.addEventListener("message", async e => {
  const {method,id,params}=e.data;
  if(id==="close-panel"){
    window.closedAt={writes:window.writes, error:e.data.error};
    if(!e.data.error) document.querySelector("iframe").remove();
    return;
  }
  if(!method)return;
  const reply=data=>e.source.postMessage({jsonrpc:"2.0",...data},"*");
  if(method==="ui/initialize"){
    reply({id,result:{protocolVersion:params.protocolVersion,hostInfo:{name:"test",version},
      hostCapabilities:{serverTools:{},serverResources:{}},
      hostContext:{theme,displayMode:"fullscreen",locale}}});
  }else if(method==="ui/notifications/initialized"){
    reply({method:"ui/notifications/tool-result",params:await localRpc({name:"open_thread_notes"})});
    window.delivered=true;
  }else if(method==="tools/call"){
    const key=params.arguments?.revision?"history":params.name;
    if(gates[key]){
      await new Promise(resolve=>gates[key]=resolve);
      if(!document.querySelector("iframe"))return;
    }
    const result=await localRpc(params);
    if(key==="save_note_panel")window.writes++;
    reply({id,result});
    if(key==="history")window.historyReplies=(window.historyReplies||0)+1;
  }
});
</script>"""


class Panel(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.addClassCleanup(cls.pw.stop)
        cls.browser = cls.pw.chromium.launch(headless=True, executable_path=os.getenv("PANEL_BROWSER"))
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.server = subprocess.Popen(
            [os.environ.get("PANEL_NODE", "node"), str(PLUGIN / "server.cjs")], encoding="utf-8", stdin=subprocess.PIPE,
            stdout=subprocess.PIPE, env=dict(os.environ, THREAD_NOTES_TEST_DIR=tmp.name))
        self.addCleanup(self.shutdown)
        self.seq = 0
        self.sid = str(uuid4())
        self.title = "接續 Session Note 專案"
        self.model_error = None
        self.rpc("initialize", dict(protocolVersion="2025-11-25", capabilities={},
                                    clientInfo=dict(name="panel-test", version="1")))
        self.server.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
        self.page = self.browser.new_page(viewport=dict(width=375, height=670))
        self.addCleanup(self.page.close)
        self.page.set_default_timeout(5000)
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.route("**/*", lambda route: route.abort())
        self.page.expose_function("localRpc", self.bridge)
        self.page.set_content(HOST)

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def shutdown(self):
        self.server.stdin.close()
        self.server.wait(timeout=5)
        self.server.stdout.close()

    def rpc(self, method, params):
        self.seq += 1
        request = dict(jsonrpc="2.0", id=self.seq, method=method, params=params)
        self.server.stdin.write(json.dumps(request) + "\n")
        self.server.stdin.flush()
        while True:
            result = json.loads(self.server.stdout.readline())
            if "id" in result:
                self.assertEqual(result["id"], self.seq)
                return result["result"]

    def tool(self, name, **args):
        return self.rpc("tools/call", dict(name=name, arguments=args, _meta=dict(threadId=self.sid)))

    def note(self):
        return self.tool("read_thread_note")["structuredContent"]

    def update(self, **patch):
        result = self.tool("update_thread_note", token=self.note()["token"], **patch)
        self.assertTrue(result["structuredContent"]["ok"])

    def bridge(self, params):
        name, args = params["name"], params.get("arguments", {})
        # Never request a real chat, account or model.
        if name in ("list_summary_models", "preview_thread_summary"):
            binding = self.note()["binding"]
            if args["binding"] != binding:
                return dict(isError=True, content=[], _meta=dict(threadNotesError="switched"))
            if self.model_error:
                return dict(isError=True, content=[], _meta=dict(threadNotesError=self.model_error))
            data = dict(binding=binding, chatName=self.title, current="demo",
                        models=[dict(id="demo", name="Demo")])
            if name == "preview_thread_summary":
                data["draft"] = dict(goal="Workshop", thought="Confirm seating.", model="demo",
                                     modelName="Demo", turns=2, clipped=False)
            return dict(content=[], _meta=dict(threadNotes=data))
        return self.tool(name, **args)

    def open(self, version="26.928.20710", locale="zh-TW", theme="light", supported=True):
        self.page.evaluate("""opts=>{
          Object.assign(window,opts);
          const f=document.createElement('iframe');f.srcdoc=html;document.body.append(f);
        }""", dict(html=(PLUGIN / "panel.html").read_text(encoding="utf-8"), version=version, locale=locale, theme=theme))
        self.page.wait_for_function("window.delivered")
        self.f = self.page.frames[-1]
        if supported and not self.model_error:
            expect(self.loc("model")).to_be_enabled()
        return self.f

    def loc(self, name):
        return self.f.locator("#" + name)

    def hold(self, key):
        self.page.evaluate("k=>gates[k]=true", key)

    def release(self, key):
        self.page.wait_for_function("k=>typeof gates[k]==='function'", arg=key)
        self.page.evaluate("k=>{gates[k]();delete gates[k]}", key)

    def test_checkbox_scope(self):
        self.open()
        box = self.f.get_by_role("checkbox")
        expect(box).to_have_accessible_name(f"[{self.title}]")
        expect(box).not_to_be_checked()
        box.check()
        expect(box).to_be_enabled()
        expect(self.loc("status")).to_have_text("尚無筆記")
        self.assertTrue(self.tool("open_thread_notes")["_meta"]["threadNotes"]["checked"])
        self.loc("refresh").click()
        expect(self.loc("refresh")).to_be_enabled()
        expect(box).to_be_checked()
        self.sid = str(uuid4())
        # A pending model lookup may already have detected the change and locked refresh.
        self.f.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(self.loc("reason")).to_contain_text("對話已切換")
        expect(box).to_be_disabled()
        expect(box).not_to_be_checked()

    def test_chat_heading_above_status_time_and_actions(self):
        self.title = "調整對話筆記與讀取提示"
        self.open(theme="dark")
        expect(self.f.get_by_role("heading", level=1)).to_have_accessible_name(f"[{self.title}]")
        expect(self.loc("fallbackName")).to_be_hidden()
        expect(self.loc("chatName")).to_have_css("font-weight", "650")
        for saved in (False, True):
            if saved:
                self.loc("goal").fill("Check alignment")
                expect(self.loc("status")).to_have_text("已儲存")
                expect(self.loc("savedTime")).to_be_visible()
            else:
                expect(self.loc("savedTime")).to_be_hidden()
            for width in (240, 270, 300, 315, 320, 334, 335, 375, 450, 520):
                with self.subTest(width=width, saved=saved):
                    self.page.set_viewport_size(dict(width=width, height=650))
                    first = [self.loc(k).bounding_box() for k in ("checked", "chatName")]
                    row = [".stamp i", "#status"] + (["#savedTime"] if saved else [])
                    second = [self.f.locator(s).bounding_box() for s in row + ["#refresh", "#history", "#settings"]]
                    for boxes in (first, second):
                        centers = [b["y"] + b["height"] / 2 for b in boxes]
                        self.assertLess(max(centers) - min(centers), 1)
                        for left, right in zip(boxes, boxes[1:]):
                            self.assertLessEqual(left["x"] + left["width"], right["x"])
                        self.assertLessEqual(boxes[-1]["x"] + boxes[-1]["width"], width)
                    self.assertLessEqual(max(b["y"] + b["height"] for b in first), min(b["y"] for b in second))
                    self.assertAlmostEqual(first[0]["x"] + first[0]["width"] / 2,
                                           second[0]["x"] + second[0]["width"] / 2, delta=0.1)
                    self.assertAlmostEqual(first[1]["x"], second[1]["x"], delta=1)
                    self.assertTrue(self.loc("status").evaluate("n=>n.scrollWidth<=n.clientWidth"))
                    self.assertTrue(self.f.evaluate("document.documentElement.scrollWidth<=innerWidth"))

    def test_compact_header_and_working_notes(self):
        self.open()
        self.loc("checked").check()
        self.loc("goal").fill("調整樣式")
        expect(self.loc("savedTime")).to_be_visible()
        for width, height in ((315, 492), (375, 670), (520, 800)):
            with self.subTest(width=width, height=height):
                self.page.set_viewport_size(dict(width=width, height=height))
                header, goal, notes = [self.f.locator(s).bounding_box() for s in
                                       ("header", ".focus", ".writing label")]
                self.assertAlmostEqual(goal["y"] - header["y"] - header["height"],
                                       5 if height <= 550 else 6, delta=0.1)
                self.assertAlmostEqual(notes["y"] - goal["y"] - goal["height"],
                                       12 if height <= 550 else 14, delta=0.1)
                self.assertAlmostEqual(self.loc("status").bounding_box()["x"], notes["x"], delta=0.1)

    def test_checkbox_write_finishes_before_teardown(self):
        self.open()
        self.hold("set_note_checked")
        self.loc("checked").check()
        self.page.wait_for_function("typeof gates.set_note_checked==='function'")
        self.page.evaluate("""document.querySelector('iframe').contentWindow.postMessage(
          {jsonrpc:'2.0',method:'ui/resource-teardown',id:'close-panel',params:{}},'*')""")
        self.release("set_note_checked")
        self.page.wait_for_function("window.closedAt")
        self.assertTrue(self.tool("open_thread_notes")["_meta"]["threadNotes"]["checked"])
        self.page.evaluate("window.delivered=false")
        self.open()
        expect(self.loc("checked")).to_be_checked()
        self.loc("checked").uncheck()
        expect(self.loc("checked")).to_be_enabled()
        self.assertFalse(self.tool("open_thread_notes")["_meta"]["threadNotes"]["checked"])
        self.assertEqual(self.note()["revision"], 0)

    def test_initial_chat_waits_and_recovers(self):
        self.model_error = "history"
        self.page.clock.install()
        self.open()
        expect(self.loc("model")).to_have_text("選擇模型")
        expect(self.loc("modelWarning")).to_be_hidden()
        expect(self.loc("reloadModels")).to_be_hidden()
        expect(self.loc("summarize")).to_be_disabled()
        self.loc("goal").fill("First note")
        expect(self.loc("status")).to_have_text("已儲存")
        self.model_error = None
        self.page.clock.fast_forward(10000)
        expect(self.loc("summarize")).to_be_enabled()
        expect(self.loc("goal")).to_have_value("First note")
        self.model_error = "history"
        self.loc("refresh").click()
        expect(self.loc("modelMessage")).to_contain_text("無法讀取對話")
        expect(self.loc("reloadModels")).to_be_visible()

    def test_existing_note_keeps_history_warning(self):
        self.update(goal="Existing")
        self.model_error = "history"
        self.open()
        expect(self.loc("modelMessage")).to_contain_text("無法讀取對話")
        expect(self.loc("reloadModels")).to_be_visible()

    def test_account_error_is_visible_even_without_notes(self):
        self.model_error = "account"
        self.open()
        expect(self.loc("modelMessage")).to_contain_text("請登入")
        expect(self.loc("reloadModels")).to_be_visible()

    def refresh_title(self):
        # During the initial background read the button can become disabled
        # between Playwright's pointerdown and click. Check and click in one turn.
        expect(self.loc("refresh")).to_be_visible()
        self.f.wait_for_function("""() => {
            const button = document.querySelector('#refresh');
            if (!button || button.disabled) return false;
            button.click();
            return true;
        }""", timeout=5000)

    def test_title_preview_and_restore(self):
        self.update(goal="Plan")
        self.open()
        expect(self.loc("chatName")).to_have_text("[接續 Session Note 專案]")
        self.title = "A <b> & B"
        self.refresh_title()
        expect(self.loc("chatName")).to_have_text("[A <b> & B]")
        self.assertEqual(self.loc("chatName").locator("b").count(), 0)
        self.title = ""
        self.refresh_title()
        expect(self.loc("chatName")).to_be_hidden()
        expect(self.f.get_by_role("heading", level=1)).to_have_accessible_name("對話筆記")
        self.loc("summarize").click()
        expect(self.loc("applyDraft")).to_be_visible()
        self.assertEqual(self.note()["thought"], "")
        self.loc("applyDraft").click()
        expect(self.loc("history")).to_be_enabled()
        self.assertEqual(self.note()["thought"], "Confirm seating.")
        self.loc("history").click()
        self.loc("restore").click()
        expect(self.loc("history")).to_be_enabled()
        self.assertEqual(self.note()["thought"], "")
        self.assertEqual(self.note()["revision"], 3)

    def conflict(self, **remote):
        self.update(goal="A", thought="B")
        self.open()
        self.hold("save_note_panel")
        self.loc("goal").fill("local goal")
        self.loc("thought").fill("local progress")
        self.update(**remote)
        self.release("save_note_panel")
        expect(self.loc("diff")).to_be_visible()
        self.loc("accept").click()

    def test_preserve_other_edit(self):
        self.conflict(goal="external")
        expect(self.loc("goal")).to_have_value("external")
        expect(self.loc("thought")).to_have_value("local progress")
        expect(self.loc("history")).to_be_enabled()
        self.assertEqual(self.note()["thought"], "local progress")

    def test_choose_per_field(self):
        self.conflict(goal="external", thought="remote")
        expect(self.loc("diff")).to_contain_text("remote")
        self.loc("keep").click()
        expect(self.loc("history")).to_be_enabled()
        self.assertEqual(self.note()["goal"], "external")
        self.assertEqual(self.note()["thought"], "local progress")

    def test_refresh_does_not_block_models(self):
        self.open()
        self.hold("load_note_panel")
        self.loc("refresh").click()
        self.page.wait_for_function("typeof gates.load_note_panel==='function'")
        expect(self.loc("model")).to_be_enabled()
        self.release("load_note_panel")
        expect(self.loc("refresh")).to_be_enabled()
        expect(self.loc("summarize")).to_be_enabled()

    def test_teardown_waits_for_last_edit(self):
        self.open()
        self.hold("save_note_panel")
        self.loc("thought").fill("first")
        self.loc("thought").fill("first + last")
        self.page.evaluate("""document.querySelector('iframe').contentWindow.postMessage(
          {jsonrpc:'2.0',method:'ui/resource-teardown',id:'close-panel',params:{}},'*')""")
        self.release("save_note_panel")
        self.page.wait_for_function("window.closedAt")
        result = self.page.evaluate("window.closedAt")
        self.assertIsNone(result.get("error"))
        self.assertEqual(result["writes"], 2)
        self.assertEqual(self.note()["thought"], "first + last")

    def test_teardown_rejects_unresolved_edit(self):
        self.open()
        self.hold("save_note_panel")
        self.loc("goal").fill("pending")
        self.update(goal="remote")
        self.release("save_note_panel")
        expect(self.loc("diff")).to_be_visible()
        self.page.evaluate("""document.querySelector('iframe').contentWindow.postMessage(
          {jsonrpc:'2.0',method:'ui/resource-teardown',id:'close-panel',params:{}},'*')""")
        self.page.wait_for_function("window.closedAt")
        self.assertIsNotNone(self.page.evaluate("window.closedAt.error"))
        expect(self.loc("goal")).to_have_value("pending")
        self.loc("keep").click()
        expect(self.loc("history")).to_be_enabled()
        self.assertEqual(self.note()["goal"], "pending")

    def test_switch_to_blank_chat(self):
        self.update(goal="old chat")
        self.open()
        self.sid = str(uuid4())
        self.loc("refresh").click()
        expect(self.loc("goal")).to_be_disabled()
        expect(self.loc("goal")).to_have_value("")
        expect(self.loc("chatName")).to_be_hidden()
        expect(self.loc("reason")).to_contain_text("對話已切換")
        self.assertEqual(self.note()["revision"], 0)

    def test_switch_during_save(self):
        self.update(goal="A")
        self.open()
        self.hold("save_note_panel")
        self.loc("goal").fill("unfinished")
        old = self.sid
        self.sid = str(uuid4())
        self.release("save_note_panel")
        expect(self.loc("goal")).to_be_disabled()
        expect(self.loc("goal")).to_have_value("")
        self.assertEqual(self.note()["revision"], 0)
        self.sid = old
        self.assertEqual(self.note()["goal"], "A")

    def test_switch_while_viewing_history(self):
        self.update(goal="old")
        self.update(goal="new")
        self.open()
        self.loc("history").click()
        expect(self.loc("olderText")).to_contain_text("old")
        self.sid = str(uuid4())
        self.f.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(self.loc("olderText")).to_be_empty()
        expect(self.loc("past")).to_be_hidden()
        expect(self.loc("goal")).to_be_disabled()

    def test_blue_palette_in_both_themes(self):
        self.open()
        self.loc("goal").fill("Check colors")
        expect(self.loc("status")).to_have_text("已儲存")
        dot = self.f.locator(".stamp i")
        for theme in ("light", "dark"):
            self.page.evaluate("""theme=>document.querySelector("iframe").contentWindow.postMessage(
                {jsonrpc:"2.0",method:"ui/notifications/host-context-changed",params:{theme}},"*")""", theme)
            expect(self.f.locator("html")).to_have_attribute("data-theme", theme)
            expect(dot).to_have_css("background-color", "rgb(0, 129, 251)")
            expect(dot).to_have_css("opacity", "1")
            colors = self.f.evaluate("""()=>{
              const ctx=document.createElement("canvas").getContext("2d");
              function rgb(selector,prop){
                ctx.fillStyle=getComputedStyle(document.querySelector(selector))[prop];
                ctx.fillRect(0,0,1,1);
                return Array.from(ctx.getImageData(0,0,1,1).data);
              }
              return [rgb("#summarize","backgroundColor"),rgb(".focus","backgroundColor"),
                      rgb(".focus label","color"),rgb(".writing svg","color"),rgb("#summarize","color")];
            }""")
            button, wash, label, icon, text = colors
            for red, green, blue, alpha in (button, wash, label, icon):
                self.assertEqual(alpha, 255)
                self.assertLess(red, green)
                self.assertLess(green, blue)
            self.assertEqual(label, icon)
            self.assertEqual(button, label)
            self.assertEqual(text[0] > button[0], theme == "light")

    def test_narrow_title_and_languages(self):
        self.title = "Workshop " * 40
        self.page.set_viewport_size(dict(width=270, height=650))
        self.open(locale="de", theme="dark")
        expect(self.loc("chatName")).to_have_attribute("title", "[" + self.title.strip() + "]")
        self.assertTrue(self.loc("chatName").locator("span").evaluate("n=>n.scrollWidth>n.clientWidth"))
        self.assertTrue(self.f.evaluate("document.documentElement.scrollWidth<=innerWidth"))
        self.loc("settings").click()
        self.loc("summaryLanguage").select_option("ja")
        expect(self.loc("uiLanguage")).to_be_enabled()
        self.loc("uiLanguage").select_option("zh-TW")
        expect(self.loc("fallbackName")).to_be_hidden()
        expect(self.loc("chatName")).to_have_text(f"[{self.title.strip()}]")
        self.assertEqual(self.f.evaluate("document.title"), "對話筆記")
        expect(self.loc("summaryLanguage")).to_have_value("ja")
        self.assertEqual(self.note()["revision"], 0)

    def test_old_host_stays_locked(self):
        self.update(goal="hidden")
        self.open(version="26.928.20709", supported=False)
        expect(self.loc("reason")).to_contain_text("請更新")
        expect(self.loc("goal")).to_be_disabled()
        expect(self.loc("goal")).to_have_value("")

    def test_back_ignores_delayed_history(self):
        for n in ("one", "two", "three"):
            self.update(goal=n)
        self.open()
        self.loc("history").click()
        expect(self.loc("olderText")).to_contain_text("two")
        self.hold("history")
        self.loc("older").click()
        expect(self.loc("restore")).to_be_disabled()
        self.loc("back").click()
        self.release("history")
        self.page.wait_for_function("window.historyReplies===2")
        self.f.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        expect(self.loc("past")).to_be_hidden()
        expect(self.loc("goal")).to_have_value("three")
        self.assertEqual(self.note()["revision"], 3)


if __name__ == "__main__":
    unittest.main(verbosity=2)
