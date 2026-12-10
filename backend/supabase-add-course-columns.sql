-- Run this ONCE in the Supabase SQL editor, BEFORE you push the new code.
-- It adds three optional columns to the courses table. Existing rows are not changed.
alter table courses add column if not exists department varchar(255);
alter table courses add column if not exists credits varchar(20);
alter table courses add column if not exists description text;

-- The 35 computer science courses you already have
update courses set department = 'Computer and Information Science'
where code like 'CISC %' and department is null;

select column_name from information_schema.columns where table_name = 'courses' order by ordinal_position;
