-- Independent of ordinary journeys and creator records. The matching R2
-- object has just a single random generation, never an ID.
CREATE TABLE replay_guard (
  id INTEGER PRIMARY KEY CHECK(id=1),
  generation TEXT NOT NULL CHECK(length(generation)=33),
  previous TEXT CHECK(previous IS NULL OR length(previous)=33)
);
