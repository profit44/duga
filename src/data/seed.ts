// Bilingual copy for Duga's seeded markets/rooms, keyed by the exact on-chain name.
// Markets/rooms themselves are discovered on-chain at runtime (authority = Duga builder key),
// so the live site picks them up without a redeploy. Generated from scripts/seed.cjs.
export const BUILDER = "GMyqmSiSMrZ3cYofW5rnwXjdbBPojUsgVun1Z9FqVSbF"; // devnet-only key, secret kept outside the repo

export type Category = "crypto" | "sports" | "local" | "tech";
export interface SeedCopy {
  category: Category;
  title: { id: string; en: string };
  resolution: { id: string; en: string };
}
export const MARKET_COPY: Record<string, SeedCopy> = {
  "SOL above $70 on Dec 20 2026 (CoinGecko)?": {
    "category": "crypto",
    "title": {
      "id": "Harga SOL di atas $70 pada 20 Des 2026?",
      "en": "Will SOL trade above $70 on Dec 20, 2026?"
    },
    "resolution": {
      "id": "YA jika harga SOL/USD CoinGecko pukul 23:59 WIB, 20 Des 2026 di atas $70. Saat pasar dibuat (3 Des 2026) harganya ±$66,8.",
      "en": "YES if the CoinGecko SOL/USD price at 23:59 WIB on Dec 20, 2026 is above $70. When created (Dec 3, 2026) it was ~$66.8."
    }
  },
  "BTC above $55k on Dec 20 2026 (CoinGecko)?": {
    "category": "crypto",
    "title": {
      "id": "Bitcoin di atas $55.000 pada 20 Des 2026?",
      "en": "Will Bitcoin trade above $55,000 on Dec 20, 2026?"
    },
    "resolution": {
      "id": "YA jika harga BTC/USD CoinGecko pukul 23:59 WIB, 20 Des 2026 di atas $55.000. Saat dibuat: ±$53.500.",
      "en": "YES if the CoinGecko BTC/USD price at 23:59 WIB on Dec 20, 2026 is above $55,000. When created: ~$53,500."
    }
  },
  "USD/IDR JISDOR above 18,500 on Dec 18 2026?": {
    "category": "local",
    "title": {
      "id": "Kurs JISDOR USD/IDR di atas Rp18.500 pada 18 Des 2026?",
      "en": "Will the USD/IDR JISDOR rate be above Rp18,500 on Dec 18, 2026?"
    },
    "resolution": {
      "id": "YA jika kurs JISDOR Bank Indonesia tanggal 18 Des 2026 di atas Rp18.500 per USD. Jika tidak terbit hari itu, pakai kurs terbit terakhir sebelumnya.",
      "en": "YES if Bank Indonesia's JISDOR rate for Dec 18, 2026 is above Rp18,500 per USD. If none is published that day, the last published rate before it is used."
    }
  },
  "Rain recorded in Purwokerto on Dec 20 2026 (BMKG)?": {
    "category": "local",
    "title": {
      "id": "Purwokerto hujan pada 20 Des 2026 (data BMKG)?",
      "en": "Will it rain in Purwokerto on Dec 20, 2026 (BMKG data)?"
    },
    "resolution": {
      "id": "YA jika data BMKG mencatat curah hujan > 0 mm di Purwokerto/Banyumas pada 20 Des 2026.",
      "en": "YES if BMKG records rainfall > 0 mm for Purwokerto/Banyumas on Dec 20, 2026."
    }
  },
  "Indonesia FIFA ranking up in Dec 2026 update?": {
    "category": "sports",
    "title": {
      "id": "Ranking FIFA Timnas Indonesia naik di pembaruan Desember 2026?",
      "en": "Will Indonesia's FIFA men's ranking improve in the Dec 2026 update?"
    },
    "resolution": {
      "id": "YA jika peringkat FIFA putra Indonesia di rilis resmi FIFA Desember 2026 lebih baik dari rilis sebelumnya. Jika tidak ada rilis sampai 20 Des 2026: TIDAK.",
      "en": "YES if Indonesia's men's rank in FIFA's official December 2026 release is better than in the previous release. No release by Dec 20, 2026: NO."
    }
  },
  "Solana mainnet halt before Dec 20 2026?": {
    "category": "tech",
    "title": {
      "id": "Mainnet Solana berhenti (halt) sebelum 20 Des 2026?",
      "en": "Will Solana mainnet halt before Dec 20, 2026?"
    },
    "resolution": {
      "id": "YA jika status.solana.com atau Solana Foundation mengonfirmasi mainnet-beta berhenti memproduksi blok (halt) antara 3–20 Des 2026.",
      "en": "YES if status.solana.com or the Solana Foundation confirms mainnet-beta stopped producing blocks (a halt) between Dec 3 and Dec 20, 2026."
    }
  }
};

export const ROOM_COPY: Record<string, { title: { id: string; en: string } }> = {
  "Duga: BTC higher on Dec 14 than on Dec 7 2026?": {
    "title": {
      "id": "BTC lebih tinggi pada 14 Des daripada 7 Des 2026?",
      "en": "Will BTC be higher on Dec 14 than on Dec 7, 2026?"
    }
  }
};

/** Display order on the home page. */
export const MARKET_ORDER = ["SOL above $70 on Dec 20 2026 (CoinGecko)?","BTC above $55k on Dec 20 2026 (CoinGecko)?","USD/IDR JISDOR above 18,500 on Dec 18 2026?","Rain recorded in Purwokerto on Dec 20 2026 (BMKG)?","Indonesia FIFA ranking up in Dec 2026 update?","Solana mainnet halt before Dec 20 2026?"];
