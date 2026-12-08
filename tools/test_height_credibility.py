import unittest
import osmium

from build_world import ROOT, height_facts, heights

BADS={350986462:('6',5,15.5),444145118:('260',8,24.8),499025854:('5',5,15.5)}

class HeightCredibilityTests(unittest.TestCase):
    def test_the_three_archived_contradictions_preserve_raw_osm_tags(self):
        found={}
        for w in osmium.FileProcessor(str(ROOT/'data/uttara-source.osm.pbf'),osmium.osm.WAY).with_filter(osmium.filter.IdFilter(BADS)):
            raw,lvl,target=BADS[w.id]
            h,lv,src,review=height_facts(dict(w.tags))
            self.assertEqual((h,lv,src),(target,lvl,'levels-estimate'))
            self.assertEqual(review['osmHeight'],raw)
            self.assertEqual(review['osmHeightM'],float(raw))
            self.assertEqual(review['osmLevels'],lvl)
            found[w.id]=review['reason']
        self.assertEqual(set(found),set(BADS))

    def test_inclusive_bounded_ratio_and_no_level_tags(self):
        for t,want in [
            ({'height':'9.0 m','building:levels':'5'},(9.0,5,'height')),
            ({'height':'40','building:levels':'5'},(40.0,5,'height')),
            ({'height':'80 ft','building:levels':'8'},(24.4,8,'height')),
            ({'height':'30','building:levels':'1'},(30.0,1,'height')),
            ({'height':'34','building:levels':'12'},(34.0,12,'height')),
            ({'height':'42'},(42.0,None,'height')),
            ({'height':'unknown','building:levels':'3'},(9.3,3,'levels-estimate')),
            ({'building':'commercial'},(9.3,None,'type-estimate')),
        ]:
            self.assertEqual(heights(t),want)
            self.assertIsNone(height_facts(t)[3])

    def test_below_or_above_ratio_is_not_treated_as_observed_height(self):
        for raw in ['8.99','40.01']:
            t={'height':raw,'building:levels':'5'}
            self.assertEqual(heights(t),(15.5,5,'levels-estimate'))
            self.assertEqual(height_facts(t)[3]['osmHeight'],raw)

if __name__=='__main__':
    unittest.main()
