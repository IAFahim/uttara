import unittest
from shapely.geometry import LineString
from build_world import endpoint_nodes

class SourceEndpointTests(unittest.TestCase):
    def test_preserves_returned_loop_start_if_unique(self):
        xy=[(-1,0),(0,0),(0,1),(1,0),(0,0)]
        ids=[5,9,12,15,9]
        loop=LineString(xy[1:])
        self.assertEqual(endpoint_nodes(xy,ids,0,4,loop),(9,9))

    def test_no_snap_to_coincident_distinct_node(self):
        xy=[(-1,0),(0,0),(0,1),(1,0),(0,0)]
        ids=[5,7,12,15,9]
        self.assertEqual(endpoint_nodes(xy,ids,0,4,LineString(xy[1:])),(None,9))

    def test_open_clip_does_not_reassign(self):
        xy=[(-1,0),(0,0),(0,1),(1,0),(0,0)]
        ids=[5,9,12,15,9]
        self.assertEqual(endpoint_nodes(xy,ids,0,4,LineString([(0,0),(0,1),(1,0)])),(None,None))

if __name__=='__main__':
    unittest.main()
