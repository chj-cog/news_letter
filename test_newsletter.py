import unittest
from unittest.mock import Mock, patch
from demo import items, model
from editor import build
from main import deliver, render
from sources import extract


class Tests(unittest.TestCase):
    def run_graph(self,n,ask=model):
        return build(lambda s: {"preview":render(s.get("verified",[]),"test")},ask,lambda:items(n)).invoke({})

    def test_tournament(self):
        spy=Mock(side_effect=model)
        state=self.run_graph(100,spy)
        ranks=[(c.kwargs["stage"],len(c.kwargs["candidates"]),c.kwargs["n"])
               for c in spy.call_args_list if c.args[0]=="rank"]
        self.assertEqual(ranks,[("예선",40,8),("예선",40,8),("예선",20,8),("본선",24,5)])
        self.assertEqual(len(state["verified"]),5)
        self.assertIn("AI 뉴스 5선",state["preview"])
        self.assertIn("팀에 미칠 영향",state["preview"])
        self.assertEqual([x["stage"] for x in state["audit"][:4]],["예선"]*3+["본선"])
        self.assertEqual(state["audit"][3]["candidates"][0]["reason"],"예시")

    def test_empty(self):
        spy=Mock()
        self.assertIn("새 소식 없음",self.run_graph(0,spy)["preview"])
        spy.assert_not_called()

    def test_retry_and_replace(self):
        failures=[]
        def reject(task,**data):
            if task=="verify" and data["draft"]["id"]==0:
                failures.append(0)
                return dict(ok=False,reason="근거 부족")
            return model(task,**data)
        state=self.run_graph(8,reject)
        self.assertEqual(len(failures),2)
        self.assertEqual([x["label"] for x in state["audit"] if x.get("reason")=="근거 부족"],
                         ["재작성","제외"])
        self.assertEqual([s["facts"][0]["id"] for s in state["verified"]],[1,2,3,4,5])

    def test_invalid_quote(self):
        def invalid(task,**data):
            out=model(task,**data)
            if task=="write":
                out["index"]=-1
            return out
        with self.assertRaises(RuntimeError):
            self.run_graph(1,invalid)

    def test_unverified_year(self):
        def wrong_date(task,**data):
            out=model(task,**data)
            if task=="write":
                out["text"]="2025년부터 적용됩니다."
            return out
        with self.assertRaises(RuntimeError):
            self.run_graph(1,wrong_date)

    def test_extract(self):
        self.assertEqual(extract('<article>광고</article><div id="article-view-content-div"><p>본문</p></div>'),"본문")

    @patch("main.requests.get")
    @patch("main.requests.post")
    def test_delivery(self,post,get):
        post.return_value.status_code=get.return_value.status_code=200
        post.return_value.json.return_value={"id":"123"}
        get.return_value.json.return_value={"content":"테스트"}
        deliver("https://example.org","테스트")
        post.assert_called_once()
        get.assert_called_once()


if __name__=="__main__":
    unittest.main()
