<?php

declare(strict_types=1);

// Adjust the namespace to the target codebase when copying.
namespace Aguifer\Snippets\Collections;

final class RemoveByKey
{
    /**
     * Returns a new array holding every entry of `$collection` whose key is not in `$keysToRemove`.
     *
     * Behaviour:
     * - PHP arrays are values, so the caller's array is never modified.
     * - Keys, including their order, are preserved; the result is not re-indexed.
     * - Keys in `$keysToRemove` that `$collection` does not contain are ignored; duplicates are harmless.
     * - `$keysToRemove` may be any iterable (array, Generator, Traversable) and is iterated exactly once.
     * - Keys follow PHP's array-key coercion, so "1" and 1 name the same entry.
     *
     * @template TValue
     *
     * @param array<int|string, TValue> $collection The source array.
     * @param iterable<int|string> $keysToRemove Keys to leave out of the result.
     *
     * @return array<int|string, TValue> A new array containing the remaining entries.
     *
     * @snippet collections/remove-by-key@1.0.0
     */
    public static function removeByKey(array $collection, iterable $keysToRemove): array
    {
        $removalLookup = [];
        foreach ($keysToRemove as $keyToRemove) {
            $removalLookup[$keyToRemove] = true;
        }

        return array_diff_key($collection, $removalLookup);
    }
}
