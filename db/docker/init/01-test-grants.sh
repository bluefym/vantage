#!/bin/sh
# Runs once, when the MySQL volume is first created.
# Lets the app user create and drop throwaway test databases named vantage_test_*.
set -e
mysql -uroot -p"$MYSQL_ROOT_PASSWORD" <<SQL
GRANT ALL PRIVILEGES ON \`vantage_test_%\`.* TO '${MYSQL_USER}'@'%';
FLUSH PRIVILEGES;
SQL
