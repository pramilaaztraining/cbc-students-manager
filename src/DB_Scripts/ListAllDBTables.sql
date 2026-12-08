
{/*
This SQL query lists every table in the public schema along with a single comma-separated list of all its column names in their exact table order. It acts as a quick schema dump / database cheat sheet in PostgreSQL.

How Each Part Works
FROM information_schema.columns: Reads from PostgreSQL's standard metadata catalog that describes columns across tables and views in the database.

WHERE table_schema = 'public': Filters to tables in the public schema, ignoring system schemas like pg_catalog and information_schema.

STRING_AGG(column_name, ', ' ORDER BY ordinal_position) AS columns: Glues all column names of a table into one text string separated by , , sorted by ordinal_position (column 1, column 2, column 3, and so on) instead of returning one row per column.

GROUP BY table_name: Groups all column rows belonging to the same table into one row per table so STRING_AGG can combine them.

ORDER BY table_name: Sorts the final list of tables alphabetically from A to Z.

Practical Uses
Checking exact column names before writing SELECT, INSERT, or UPDATE statements (as seen when inspecting your tables in pgAdmin).

Comparing schemas across environments (for example, local localhost vs. production/staging) or documenting table structures quickly.

Spotting naming inconsistencies across tables (such as student_id vs. user_id or role vs. role_id).
*/}


SELECT table_name,
       STRING_AGG(column_name, ', ' ORDER BY ordinal_position) AS columns
FROM information_schema.columns
WHERE table_schema = 'public'
GROUP BY table_name
ORDER BY table_name;