"""The source list parses. CI runs this so that a PyYAML update is exercised."""

from build_framework import HERE, read_sources


def test_every_source_has_a_reference_and_an_address():
    sources = read_sources(HERE / "oscal.yaml")

    assert sources
    assert all(source["ref"] and source["oscal"] for source in sources)
