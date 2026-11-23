import sqlite3

DB = r"D:\github\SCD__project\data\researchradar.db"
conn = sqlite3.connect(DB)
cur = conn.cursor()
cur.execute("DELETE FROM paper_cache WHERE query LIKE 'openalex:%'")
deleted = cur.rowcount
conn.commit()
remaining = cur.execute("SELECT count(*) FROM paper_cache").fetchone()[0]
conn.close()
print(f"deleted={deleted} remaining={remaining}")
