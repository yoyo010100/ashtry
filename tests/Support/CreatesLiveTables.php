<?php

namespace Tests\Support;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Creates tables in the in-memory test database from docs/SCHEMA_SOURCE_OF_TRUTH.md.
 *
 * The live MySQL schema is not managed by migrations, so there is nothing for
 * RefreshDatabase to run. Building from the document means a model that uses a
 * column the live database lacks fails its tests. Indexes, foreign keys, ENUM
 * values and column lengths are not reproduced.
 */
trait CreatesLiveTables
{
    protected function createLiveTables(string ...$tables): void
    {
        $connection = DB::connection();

        if ($connection->getDriverName() !== 'sqlite' || $connection->getDatabaseName() !== ':memory:') {
            throw new RuntimeException('Refusing to create tables outside the in-memory test database. Run "php artisan config:clear".');
        }

        foreach ($tables as $table) {
            $connection->statement("create table {$table} (".implode(', ', $this->columnDefinitions($table)).')');
        }
    }

    /**
     * @return list<string>
     */
    private function columnDefinitions(string $table): array
    {
        $document = str_replace("\r\n", "\n", file_get_contents(base_path('docs/SCHEMA_SOURCE_OF_TRUTH.md')));

        if (! preg_match("/^### {$table}\n(.*?)(?=^###? |\z)/ms", $document, $section)) {
            throw new RuntimeException("Table [{$table}] is not in the schema document.");
        }

        preg_match_all(
            '/^\| \d+ \| `(?<name>\w+)` \| `(?<type>.+?)` \| (?<nullable>YES|NO) \| `(?<default>.*?)` \| (?<extra>.+?) \| (?<key>.+?) \|$/m',
            $section[1],
            $columns,
            PREG_SET_ORDER,
        );

        $definitions = array_map(function (array $column): string {
            if (str_contains($column['extra'], 'auto_increment')) {
                return "{$column['name']} integer primary key autoincrement";
            }

            $type = match (true) {
                (bool) preg_match('/^\w*int\b/', $column['type']) => 'integer',
                str_starts_with($column['type'], 'decimal') => 'numeric',
                default => 'text',
            };

            $default = match ($column['default']) {
                'NULL' => '',
                'CURRENT_TIMESTAMP' => ' default CURRENT_TIMESTAMP',
                default => " default '{$column['default']}'",
            };

            return $column['name'].' '.$type
                .($column['nullable'] === 'NO' ? ' not null' : '')
                .$default;
        }, $columns);

        // An auto-increment column already declares itself as the primary key above.
        $primaryKey = array_column(array_filter(
            $columns,
            fn (array $column): bool => $column['key'] === '`PRI`' && ! str_contains($column['extra'], 'auto_increment'),
        ), 'name');

        return $primaryKey === []
            ? $definitions
            : [...$definitions, 'primary key ('.implode(', ', $primaryKey).')'];
    }
}
