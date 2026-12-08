from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]


class CrawlWorkflowTest(unittest.TestCase):
    def test_crawl_panel_selects_yahoo_auctions(self):
        panel = (ROOT / "index.html").read_text(encoding="utf-8")

        self.assertRegex(
            panel,
            r'<input name="crawl-market" type="checkbox" value="yahoo-auctions" checked />\s*🇯🇵\s*Yahoo! Auctions',
        )


if __name__ == "__main__":
    unittest.main()
