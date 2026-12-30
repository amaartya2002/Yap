package studio.ai.yapwithfriends.app

/**
 * Exact Kotlin port of Yap's 4-bit Intel/DVI IMA-ADPCM packet decoder.
 * Packet layout: [predLo, predHi, stepIndex, oddFlag, ...packedNibbles]
 */
object ImaAdpcmDecoder {
    private val IMA_INDEX_TABLE = intArrayOf(
        -1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8
    )

    private val IMA_STEP_TABLE = intArrayOf(
        7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66,
        73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408,
        449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066,
        2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630,
        9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794,
        32767
    )

    fun decode(bytes: ByteArray): ShortArray {
        if (bytes.size < 4) return ShortArray(0)

        val lo = bytes[0].toInt() and 0xFF
        val hi = bytes[1].toInt() and 0xFF
        var predictor = ((lo or (hi shl 8)).toShort()).toInt()
        var stepIndex = (bytes[2].toInt() and 0xFF).coerceIn(0, 88)
        val oddFlag = bytes[3].toInt() and 1

        val packedCount = bytes.size - 4
        val nibbleCount = (packedCount * 2 - oddFlag).coerceAtLeast(0)
        val out = ShortArray(1 + nibbleCount)
        out[0] = predictor.toShort()

        for (i in 0 until nibbleCount) {
            val packed = bytes[4 + (i shr 1)].toInt() and 0xFF
            val nibble = if ((i and 1) == 0) packed and 0x0F else (packed shr 4) and 0x0F

            val step = IMA_STEP_TABLE[stepIndex]
            var delta = step shr 3
            if ((nibble and 4) != 0) delta += step
            if ((nibble and 2) != 0) delta += step shr 1
            if ((nibble and 1) != 0) delta += step shr 2

            predictor = if ((nibble and 8) != 0) predictor - delta else predictor + delta
            predictor = predictor.coerceIn(-32768, 32767)

            stepIndex = (stepIndex + IMA_INDEX_TABLE[nibble]).coerceIn(0, 88)
            out[1 + i] = predictor.toShort()
        }

        return out
    }

    fun decodeRawPcm(bytes: ByteArray): ShortArray {
        val sampleCount = bytes.size / 2
        if (sampleCount == 0) return ShortArray(0)
        val out = ShortArray(sampleCount)
        for (i in 0 until sampleCount) {
            val lo = bytes[i * 2].toInt() and 0xFF
            val hi = bytes[i * 2 + 1].toInt() and 0xFF
            out[i] = (lo or (hi shl 8)).toShort()
        }
        return out
    }
}
