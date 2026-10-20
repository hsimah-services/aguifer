<?php

declare(strict_types=1);

namespace Aguifer\Snippets\Collections;

use Generator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/RemoveByKey.php';

final class RemoveByKeyTest extends TestCase
{
    /**
     * @return array<string, array{array<int|string, mixed>, mixed, array<int|string, mixed>}>
     */
    public static function sharedVectors(): array
    {
        $vectorsFile = json_decode(
            (string) file_get_contents(__DIR__ . '/../vectors.json'),
            true,
            512,
            JSON_THROW_ON_ERROR,
        );

        $applicableCases = [];
        foreach ($vectorsFile['cases'] as $vectorCase) {
            $skippedLanguages = array_column($vectorCase['skip'] ?? [], 'language');
            if (in_array('php', $skippedLanguages, true)) {
                continue;
            }
            $applicableCases[$vectorCase['name']] = [
                $vectorCase['input']['collection'],
                $vectorCase['input']['keys'],
                $vectorCase['expected'],
            ];
        }

        return $applicableCases;
    }

    /**
     * @param array<int|string, mixed> $collection
     * @param array<int|string, mixed> $expected
     */
    #[DataProvider('sharedVectors')]
    public function testSharedVectors(array $collection, mixed $encodedKeys, array $expected): void
    {
        $collectionBefore = $collection;

        $result = RemoveByKey::removeByKey($collection, self::decodeKeys($encodedKeys));

        self::assertSame($expected, $result);
        self::assertSame($collectionBefore, $collection);
    }

    public function testPreservesKeyOrderWithoutReindexing(): void
    {
        $result = RemoveByKey::removeByKey([10 => 'a', 20 => 'b', 30 => 'c'], [20]);

        self::assertSame([10 => 'a', 30 => 'c'], $result);
    }

    public function testNumericAndStringKeysAreTheSameKey(): void
    {
        self::assertSame([2 => 'two'], RemoveByKey::removeByKey([1 => 'one', 2 => 'two'], ['1']));
        self::assertSame([2 => 'two'], RemoveByKey::removeByKey(['1' => 'one', '2' => 'two'], [1]));
    }

    public function testConsumesAGeneratorOfKeysExactlyOnce(): void
    {
        $pulls = 0;
        $keys = (static function () use (&$pulls): Generator {
            foreach (['a', 'b'] as $key) {
                $pulls++;
                yield $key;
            }
        })();

        RemoveByKey::removeByKey(['a' => 1, 'b' => 2, 'c' => 3], $keys);

        self::assertSame(2, $pulls);
    }

    /**
     * Decodes the tagged encoding from docs/CONVENTIONS.md. Only `$iterable` is used by this entry.
     *
     * @return iterable<int|string>
     */
    private static function decodeKeys(mixed $encodedKeys): iterable
    {
        if (is_array($encodedKeys) && array_key_exists('$iterable', $encodedKeys)) {
            return (static function () use ($encodedKeys): Generator {
                yield from $encodedKeys['$iterable'];
            })();
        }

        return $encodedKeys;
    }
}
