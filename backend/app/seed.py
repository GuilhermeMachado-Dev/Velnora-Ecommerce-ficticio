from __future__ import annotations

import asyncio
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select

from app.core.database import AsyncSessionLocal
from app.models import Product, ProductVariant

TOPS_SIZE_GUIDE: dict[str, Any] = {
    "unit": "cm",
    "fit": "Modelagem oversized estruturada. Para caimento mais ajustado, escolha um tamanho abaixo.",
    "sizes": {
        "P": {"chest": "114", "length": "70", "shoulder": "52", "recommended_height_cm": "165-174", "recommended_weight_kg": "58-70"},
        "M": {"chest": "120", "length": "73", "shoulder": "54", "recommended_height_cm": "172-180", "recommended_weight_kg": "68-80"},
        "G": {"chest": "126", "length": "76", "shoulder": "56", "recommended_height_cm": "178-187", "recommended_weight_kg": "78-92"},
        "GG": {"chest": "132", "length": "79", "shoulder": "58", "recommended_height_cm": "184-195", "recommended_weight_kg": "90-108"},
    },
}

JACKETS_SIZE_GUIDE: dict[str, Any] = {
    "unit": "cm",
    "fit": "Modelagem boxy cropped arquitetural com ombro levemente deslocado.",
    "sizes": {
        "P": {"chest": "116", "length": "64", "sleeve": "62", "recommended_height_cm": "165-174", "recommended_weight_kg": "58-70"},
        "M": {"chest": "122", "length": "67", "sleeve": "64", "recommended_height_cm": "172-181", "recommended_weight_kg": "69-82"},
        "G": {"chest": "128", "length": "70", "sleeve": "66", "recommended_height_cm": "179-188", "recommended_weight_kg": "80-95"},
        "GG": {"chest": "134", "length": "73", "sleeve": "68", "recommended_height_cm": "185-196", "recommended_weight_kg": "92-112"},
    },
}

FOOTWEAR_SIZE_GUIDE: dict[str, Any] = {
    "unit": "cm (palmilha)",
    "fit": "Forma padrão brasileira. Se estiver entre dois números ou preferir meia grossa, suba um número.",
    "sizes": {
        "38": {"insole_cm": "25.5", "eu": "40", "us": "7"},
        "39": {"insole_cm": "26.2", "eu": "41", "us": "8"},
        "40": {"insole_cm": "26.9", "eu": "42", "us": "8.5"},
        "41": {"insole_cm": "27.5", "eu": "43", "us": "9.5"},
        "42": {"insole_cm": "28.2", "eu": "44", "us": "10"},
        "43": {"insole_cm": "28.9", "eu": "45", "us": "11"},
    },
}

RING_SIZE_GUIDE: dict[str, Any] = {
    "unit": "mm (diâmetro interno)",
    "fit": "Aro anatômico polido internamente para conforto contínuo.",
    "sizes": {
        "18": {"diameter_mm": "17.8", "circumference_mm": "56"},
        "20": {"diameter_mm": "19.1", "circumference_mm": "60"},
        "22": {"diameter_mm": "20.4", "circumference_mm": "64"},
    },
}

BAG_SIZE_GUIDE: dict[str, Any] = {
    "unit": "cm",
    "fit": "Tamanho único com alça tática ajustável de 78cm a 132cm.",
    "sizes": {
        "U": {"width": "24", "height": "16", "depth": "7.5", "capacity_liters": "3.0L"},
    },
}

CATALOG_SEED: list[dict[str, Any]] = [
    {
        "slug": "jaqueta-bomber-scorpio-obsidian",
        "name": "Jaqueta Bomber Scorpio Obsidian",
        "description": (
            "Bomber arquitetural confeccionada em nylon balístico italiano acetinado com forro interno em cetim "
            "vermelho-escorpião. Zíper metálico gunmetal bidirecional, bolso utilitário na manga e bordado tonal "
            "do emblema BACCHI nas costas."
        ),
        "category": "jaquetas",
        "brand": "BACCHI",
        "material": "100% Nylon Balístico Italiano 280g · Forro Cetim Crimson",
        "featured": True,
        "size_guide_json": JACKETS_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-BMB-OBS-P",
                "color_name": "Obsidian Black",
                "color_hex": "#0E0E12",
                "size": "P",
                "price": Decimal("890.00"),
                "stock_quantity": 6,
                "weight_grams": 820,
                "images_json": [
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BMB-OBS-M",
                "color_name": "Obsidian Black",
                "color_hex": "#0E0E12",
                "size": "M",
                "price": Decimal("890.00"),
                "stock_quantity": 9,
                "weight_grams": 850,
                "images_json": [
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BMB-OBS-G",
                "color_name": "Obsidian Black",
                "color_hex": "#0E0E12",
                "size": "G",
                "price": Decimal("890.00"),
                "stock_quantity": 4,
                "weight_grams": 890,
                "images_json": [
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BMB-OBS-GG",
                "color_name": "Obsidian Black",
                "color_hex": "#0E0E12",
                "size": "GG",
                "price": Decimal("890.00"),
                "stock_quantity": 0,
                "weight_grams": 920,
                "images_json": [
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BMB-CRM-M",
                "color_name": "Crimson Shadow",
                "color_hex": "#7D0A16",
                "size": "M",
                "price": Decimal("920.00"),
                "stock_quantity": 5,
                "weight_grams": 850,
                "images_json": [
                    "https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BMB-CRM-G",
                "color_name": "Crimson Shadow",
                "color_hex": "#7D0A16",
                "size": "G",
                "price": Decimal("920.00"),
                "stock_quantity": 3,
                "weight_grams": 890,
                "images_json": [
                    "https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BMB-CRM-GG",
                "color_name": "Crimson Shadow",
                "color_hex": "#7D0A16",
                "size": "GG",
                "price": Decimal("920.00"),
                "stock_quantity": 0,
                "weight_grams": 920,
                "images_json": [
                    "https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "jaqueta-couro-moto-veneno",
        "name": "Jaqueta Couro Moto Veneno",
        "description": (
            "Couro bovino full-grain de curtimento vegetal com acabamento matte profundo. Recortes ergonômicos nos "
            "ombros, ferragens escovadas em preto fosco e pesponto oculto carmesim na gola interna."
        ),
        "category": "jaquetas",
        "brand": "BACCHI",
        "material": "100% Couro Legítimo Full-Grain · Ferragens Zamac Black",
        "featured": True,
        "size_guide_json": JACKETS_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-MTO-PRT-P",
                "color_name": "Preto Fosco",
                "color_hex": "#111114",
                "size": "P",
                "price": Decimal("1490.00"),
                "stock_quantity": 0,
                "weight_grams": 1420,
                "images_json": [
                    "https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-MTO-PRT-M",
                "color_name": "Preto Fosco",
                "color_hex": "#111114",
                "size": "M",
                "price": Decimal("1490.00"),
                "stock_quantity": 5,
                "weight_grams": 1480,
                "images_json": [
                    "https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-MTO-PRT-G",
                "color_name": "Preto Fosco",
                "color_hex": "#111114",
                "size": "G",
                "price": Decimal("1490.00"),
                "stock_quantity": 3,
                "weight_grams": 1540,
                "images_json": [
                    "https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-MTO-GRF-M",
                "color_name": "Grafite Estonado",
                "color_hex": "#2E2E35",
                "size": "M",
                "price": Decimal("1540.00"),
                "stock_quantity": 4,
                "weight_grams": 1480,
                "images_json": [
                    "https://images.unsplash.com/photo-1559551409-dadc959f76b8?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-MTO-GRF-G",
                "color_name": "Grafite Estonado",
                "color_hex": "#2E2E35",
                "size": "G",
                "price": Decimal("1540.00"),
                "stock_quantity": 2,
                "weight_grams": 1540,
                "images_json": [
                    "https://images.unsplash.com/photo-1559551409-dadc959f76b8?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "moletom-heavyweight-nocturne-520g",
        "name": "Moletom Heavyweight Nocturne 520g",
        "description": (
            "Hoodie de gramatura ultra-pesada 520gsm em algodão egípcio peluciado. Capuz duplo estruturado sem "
            "cordão, barra canelada firme e assinatura do escorpião BACCHI em bordado de alto relevo no peito."
        ),
        "category": "jaquetas",
        "brand": "BACCHI",
        "material": "100% Algodão Egípcio Heavyweight 520gsm",
        "featured": True,
        "size_guide_json": TOPS_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-HDY-CRV-P",
                "color_name": "Carvão Profundo",
                "color_hex": "#18181D",
                "size": "P",
                "price": Decimal("540.00"),
                "stock_quantity": 8,
                "weight_grams": 780,
                "images_json": [
                    "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1509942774463-acf339cf87d5?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-HDY-CRV-M",
                "color_name": "Carvão Profundo",
                "color_hex": "#18181D",
                "size": "M",
                "price": Decimal("540.00"),
                "stock_quantity": 12,
                "weight_grams": 810,
                "images_json": [
                    "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1509942774463-acf339cf87d5?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-HDY-CRV-G",
                "color_name": "Carvão Profundo",
                "color_hex": "#18181D",
                "size": "G",
                "price": Decimal("540.00"),
                "stock_quantity": 7,
                "weight_grams": 850,
                "images_json": [
                    "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1509942774463-acf339cf87d5?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-HDY-VRM-M",
                "color_name": "Vermelho Sangue",
                "color_hex": "#9E0B1A",
                "size": "M",
                "price": Decimal("560.00"),
                "stock_quantity": 5,
                "weight_grams": 810,
                "images_json": [
                    "https://images.unsplash.com/photo-1578768079052-aa76e52ff62e?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-HDY-VRM-G",
                "color_name": "Vermelho Sangue",
                "color_hex": "#9E0B1A",
                "size": "G",
                "price": Decimal("560.00"),
                "stock_quantity": 0,
                "weight_grams": 850,
                "images_json": [
                    "https://images.unsplash.com/photo-1578768079052-aa76e52ff62e?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "camiseta-oversized-scorpion-crest",
        "name": "Camiseta Oversized Scorpion Crest",
        "description": (
            "Nossa silhueta signature em algodão pima 280g pré-encolhido. Gola alta canelada de 3cm, ombro caído "
            "e estampa minimalista do Escorpião Carmesim em silk emborrachado de alta definição."
        ),
        "category": "camisetas",
        "brand": "BACCHI",
        "material": "100% Algodão Pima Peruano 280gsm",
        "featured": True,
        "size_guide_json": TOPS_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-TEE-ONX-P",
                "color_name": "Preto Ônix",
                "color_hex": "#0B0B0D",
                "size": "P",
                "price": Decimal("269.90"),
                "stock_quantity": 14,
                "weight_grams": 320,
                "images_json": [
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-TEE-ONX-M",
                "color_name": "Preto Ônix",
                "color_hex": "#0B0B0D",
                "size": "M",
                "price": Decimal("269.90"),
                "stock_quantity": 18,
                "weight_grams": 340,
                "images_json": [
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-TEE-ONX-G",
                "color_name": "Preto Ônix",
                "color_hex": "#0B0B0D",
                "size": "G",
                "price": Decimal("269.90"),
                "stock_quantity": 11,
                "weight_grams": 360,
                "images_json": [
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-TEE-ONX-GG",
                "color_name": "Preto Ônix",
                "color_hex": "#0B0B0D",
                "size": "GG",
                "price": Decimal("269.90"),
                "stock_quantity": 6,
                "weight_grams": 380,
                "images_json": [
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-TEE-WSH-P",
                "color_name": "Off-Black Washed",
                "color_hex": "#28282F",
                "size": "P",
                "price": Decimal("279.90"),
                "stock_quantity": 5,
                "weight_grams": 320,
                "images_json": [
                    "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-TEE-WSH-M",
                "color_name": "Off-Black Washed",
                "color_hex": "#28282F",
                "size": "M",
                "price": Decimal("279.90"),
                "stock_quantity": 0,
                "weight_grams": 340,
                "images_json": [
                    "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-TEE-WSH-G",
                "color_name": "Off-Black Washed",
                "color_hex": "#28282F",
                "size": "G",
                "price": Decimal("279.90"),
                "stock_quantity": 7,
                "weight_grams": 360,
                "images_json": [
                    "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "camiseta-boxy-knit-aracnideo",
        "name": "Camiseta Boxy Knit Aracnídeo",
        "description": (
            "Malha tricotada de textura micro-waffle com corte boxy contemporâneo. Caimento arquitetural que não "
            "amassa, etiqueta metálica vermelha na barra e toque frio de alta respirabilidade."
        ),
        "category": "camisetas",
        "brand": "BACCHI",
        "material": "78% Algodão Mercerizado · 22% Poliamida Técnica",
        "featured": False,
        "size_guide_json": TOPS_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-KNT-PRT-P",
                "color_name": "Preto Puro",
                "color_hex": "#09090B",
                "size": "P",
                "price": Decimal("299.90"),
                "stock_quantity": 8,
                "weight_grams": 360,
                "images_json": [
                    "https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-KNT-PRT-M",
                "color_name": "Preto Puro",
                "color_hex": "#09090B",
                "size": "M",
                "price": Decimal("299.90"),
                "stock_quantity": 10,
                "weight_grams": 380,
                "images_json": [
                    "https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-KNT-PRT-G",
                "color_name": "Preto Puro",
                "color_hex": "#09090B",
                "size": "G",
                "price": Decimal("299.90"),
                "stock_quantity": 6,
                "weight_grams": 400,
                "images_json": [
                    "https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-KNT-BSL-M",
                "color_name": "Cinza Basalto",
                "color_hex": "#3B3B44",
                "size": "M",
                "price": Decimal("299.90"),
                "stock_quantity": 5,
                "weight_grams": 380,
                "images_json": [
                    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "camiseta-manga-longa-eclipse",
        "name": "Camiseta Manga Longa Eclipse",
        "description": (
            "Segunda pele editorial de manga longa em jersey pesado com costuras flatlock aparentes em fio "
            "carmesim. Ideal para sobreposições com jaquetas ou uso solo em produções noturnas."
        ),
        "category": "camisetas",
        "brand": "BACCHI",
        "material": "95% Algodão Modal · 5% Elastano Premium",
        "featured": False,
        "size_guide_json": TOPS_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-LS-ECL-P",
                "color_name": "Preto Eclipse",
                "color_hex": "#101014",
                "size": "P",
                "price": Decimal("329.90"),
                "stock_quantity": 7,
                "weight_grams": 390,
                "images_json": [
                    "https://images.unsplash.com/photo-1622445275463-afa2ab738c34?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-LS-ECL-M",
                "color_name": "Preto Eclipse",
                "color_hex": "#101014",
                "size": "M",
                "price": Decimal("329.90"),
                "stock_quantity": 9,
                "weight_grams": 410,
                "images_json": [
                    "https://images.unsplash.com/photo-1622445275463-afa2ab738c34?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-LS-ECL-G",
                "color_name": "Preto Eclipse",
                "color_hex": "#101014",
                "size": "G",
                "price": Decimal("329.90"),
                "stock_quantity": 4,
                "weight_grams": 430,
                "images_json": [
                    "https://images.unsplash.com/photo-1622445275463-afa2ab738c34?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-LS-RBY-M",
                "color_name": "Rubi Escuro",
                "color_hex": "#6E0913",
                "size": "M",
                "price": Decimal("339.90"),
                "stock_quantity": 6,
                "weight_grams": 410,
                "images_json": [
                    "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1622445275463-afa2ab738c34?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "bota-combat-monolith-sole",
        "name": "Bota Combat Monolith Sole",
        "description": (
            "Coturno de presença monolítica com solado tratorado Vibram de 4.5cm e cabedal em couro box preto "
            "polido. Zíper lateral oculto para calce rápido e puxador traseiro com detalhe vermelho BACCHI."
        ),
        "category": "calcados",
        "brand": "BACCHI",
        "material": "Couro Box Italiano · Solado Tratorado de Borracha Alta Densidade",
        "featured": True,
        "size_guide_json": FOOTWEAR_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-BOT-BLK-39",
                "color_name": "Couro Preto",
                "color_hex": "#0E0E11",
                "size": "39",
                "price": Decimal("1190.00"),
                "stock_quantity": 4,
                "weight_grams": 1350,
                "images_json": [
                    "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BOT-BLK-40",
                "color_name": "Couro Preto",
                "color_hex": "#0E0E11",
                "size": "40",
                "price": Decimal("1190.00"),
                "stock_quantity": 6,
                "weight_grams": 1380,
                "images_json": [
                    "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BOT-BLK-41",
                "color_name": "Couro Preto",
                "color_hex": "#0E0E11",
                "size": "41",
                "price": Decimal("1190.00"),
                "stock_quantity": 0,
                "weight_grams": 1410,
                "images_json": [
                    "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BOT-BLK-42",
                "color_name": "Couro Preto",
                "color_hex": "#0E0E11",
                "size": "42",
                "price": Decimal("1190.00"),
                "stock_quantity": 5,
                "weight_grams": 1440,
                "images_json": [
                    "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BOT-CRM-40",
                "color_name": "Preto / Sola Crimson",
                "color_hex": "#5C0912",
                "size": "40",
                "price": Decimal("1240.00"),
                "stock_quantity": 3,
                "weight_grams": 1380,
                "images_json": [
                    "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BOT-CRM-42",
                "color_name": "Preto / Sola Crimson",
                "color_hex": "#5C0912",
                "size": "42",
                "price": Decimal("1240.00"),
                "stock_quantity": 4,
                "weight_grams": 1440,
                "images_json": [
                    "https://images.unsplash.com/photo-1638247025967-b4e38f787b76?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "sneaker-low-top-phantom-v2",
        "name": "Sneaker Low-Top Phantom V2",
        "description": (
            "Tênis low-top de estética brutalista em nobuck preto combinado a painéis em mesh balístico. "
            "Entressola escultórica com amortecimento de alta densidade e assinatura vermelha no calcanhar."
        ),
        "category": "calcados",
        "brand": "BACCHI",
        "material": "Nobuck Premium + Mesh Balístico · Entressola EVA Sculpted",
        "featured": True,
        "size_guide_json": FOOTWEAR_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-SNK-TBK-39",
                "color_name": "Triple Black",
                "color_hex": "#121215",
                "size": "39",
                "price": Decimal("790.00"),
                "stock_quantity": 7,
                "weight_grams": 920,
                "images_json": [
                    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-SNK-TBK-40",
                "color_name": "Triple Black",
                "color_hex": "#121215",
                "size": "40",
                "price": Decimal("790.00"),
                "stock_quantity": 10,
                "weight_grams": 940,
                "images_json": [
                    "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-SNK-TBK-41",
                "color_name": "Triple Black",
                "color_hex": "#121215",
                "size": "41",
                "price": Decimal("790.00"),
                "stock_quantity": 6,
                "weight_grams": 960,
                "images_json": [
                    "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-SNK-TBK-42",
                "color_name": "Triple Black",
                "color_hex": "#121215",
                "size": "42",
                "price": Decimal("790.00"),
                "stock_quantity": 8,
                "weight_grams": 980,
                "images_json": [
                    "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-SNK-TBK-43",
                "color_name": "Triple Black",
                "color_hex": "#121215",
                "size": "43",
                "price": Decimal("790.00"),
                "stock_quantity": 0,
                "weight_grams": 1000,
                "images_json": [
                    "https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-SNK-RED-40",
                "color_name": "Crimson Stitch",
                "color_hex": "#B50B1C",
                "size": "40",
                "price": Decimal("830.00"),
                "stock_quantity": 5,
                "weight_grams": 940,
                "images_json": [
                    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-SNK-RED-42",
                "color_name": "Crimson Stitch",
                "color_hex": "#B50B1C",
                "size": "42",
                "price": Decimal("830.00"),
                "stock_quantity": 4,
                "weight_grams": 980,
                "images_json": [
                    "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "bolsa-crossbody-tactical-leather",
        "name": "Bolsa Crossbody Tactical Leather",
        "description": (
            "Crossbody estruturada em couro granulado resistente à água com fivela magnética fidlock de engate "
            "rápido. Compartimento acolchoado interno forrado em vermelho escarlate e bolso antifurto traseiro."
        ),
        "category": "acessorios",
        "brand": "BACCHI",
        "material": "Couro Granulado Impermeável · Fivela Magnética Alumínio Anodizado",
        "featured": True,
        "size_guide_json": BAG_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-BAG-ONX-U",
                "color_name": "Couro Ônix",
                "color_hex": "#0C0C0F",
                "size": "U",
                "price": Decimal("489.90"),
                "stock_quantity": 11,
                "weight_grams": 540,
                "images_json": [
                    "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-BAG-RBY-U",
                "color_name": "Preto / Fecho Rubi",
                "color_hex": "#4B0910",
                "size": "U",
                "price": Decimal("519.90"),
                "stock_quantity": 5,
                "weight_grams": 540,
                "images_json": [
                    "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "anel-signet-escorpiao-prata-negra",
        "name": "Anel Signet Escorpião Prata Negra",
        "description": (
            "Joia autoral fundida em prata 925 com banho de ródio negro escovado e gravação em baixo-relevo do "
            "escorpião BACCHI com ponto esmaltado em vermelho carmesim."
        ),
        "category": "acessorios",
        "brand": "BACCHI",
        "material": "Prata 925 Maciça · Banho Ródio Negro · Esmalte Carmesim",
        "featured": False,
        "size_guide_json": RING_SIZE_GUIDE,
        "variants": [
            {
                "sku_code": "BCH-RNG-PRN-18",
                "color_name": "Prata Oxidada",
                "color_hex": "#292930",
                "size": "18",
                "price": Decimal("349.90"),
                "stock_quantity": 9,
                "weight_grams": 85,
                "images_json": [
                    "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-RNG-PRN-20",
                "color_name": "Prata Oxidada",
                "color_hex": "#292930",
                "size": "20",
                "price": Decimal("349.90"),
                "stock_quantity": 12,
                "weight_grams": 90,
                "images_json": [
                    "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-RNG-PRN-22",
                "color_name": "Prata Oxidada",
                "color_hex": "#292930",
                "size": "22",
                "price": Decimal("349.90"),
                "stock_quantity": 5,
                "weight_grams": 95,
                "images_json": [
                    "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-RNG-RBY-20",
                "color_name": "Black Rhodium / Rubi",
                "color_hex": "#5E0B14",
                "size": "20",
                "price": Decimal("389.90"),
                "stock_quantity": 4,
                "weight_grams": 90,
                "images_json": [
                    "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-RNG-RBY-22",
                "color_name": "Black Rhodium / Rubi",
                "color_hex": "#5E0B14",
                "size": "22",
                "price": Decimal("389.90"),
                "stock_quantity": 0,
                "weight_grams": 95,
                "images_json": [
                    "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
    {
        "slug": "oculos-sol-noctis-acetato",
        "name": "Óculos de Sol Noctis Acetato",
        "description": (
            "Armação geométrica esculpida em acetato Mazzucchelli preto absoluto com lentes Carl Zeiss escuras "
            "com leve reflexo carmesim e proteção UV400. Acompanha case rígido em couro preto."
        ),
        "category": "acessorios",
        "brand": "BACCHI",
        "material": "Acetato Italiano Mazzucchelli · Lentes Nylon UV400",
        "featured": False,
        "size_guide_json": {
            "unit": "mm",
            "fit": "Largura frontal média/ampla com ponte ergonômica.",
            "sizes": {
                "U": {"lens_width_mm": "52", "bridge_mm": "20", "temple_mm": "145"},
            },
        },
        "variants": [
            {
                "sku_code": "BCH-EYE-OBS-U",
                "color_name": "Obsidian / Lente Fumê",
                "color_hex": "#0B0B0D",
                "size": "U",
                "price": Decimal("449.90"),
                "stock_quantity": 10,
                "weight_grams": 210,
                "images_json": [
                    "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=1200&q=85",
                ],
            },
            {
                "sku_code": "BCH-EYE-CRM-U",
                "color_name": "Obsidian / Lente Crimson",
                "color_hex": "#8B0A17",
                "size": "U",
                "price": Decimal("479.90"),
                "stock_quantity": 6,
                "weight_grams": 210,
                "images_json": [
                    "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=1200&q=85",
                    "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=1200&q=85",
                ],
            },
        ],
    },
]


async def seed_database() -> None:
    created_products = 0
    created_variants = 0

    async with AsyncSessionLocal() as session:
        for item in CATALOG_SEED:
            existing_product = await session.scalar(
                select(Product).where(Product.slug == item["slug"])
            )
            if existing_product is None:
                product = Product(
                    slug=item["slug"],
                    name=item["name"],
                    description=item["description"],
                    category=item["category"],
                    brand=item["brand"],
                    material=item["material"],
                    size_guide_json=item["size_guide_json"],
                    is_active=True,
                    featured=item.get("featured", False),
                )
                session.add(product)
                await session.flush()
                created_products += 1
            else:
                product = existing_product

            for v_data in item["variants"]:
                existing_variant = await session.scalar(
                    select(ProductVariant).where(ProductVariant.sku_code == v_data["sku_code"])
                )
                if existing_variant is None:
                    variant = ProductVariant(
                        product_id=product.id,
                        sku_code=v_data["sku_code"],
                        color_name=v_data["color_name"],
                        color_hex=v_data["color_hex"],
                        size=v_data["size"],
                        price=v_data["price"],
                        stock_quantity=v_data["stock_quantity"],
                        weight_grams=v_data["weight_grams"],
                        images_json=v_data["images_json"],
                    )
                    session.add(variant)
                    created_variants += 1

        await session.commit()

        total_products = await session.scalar(select(func.count(Product.id)))
        total_variants = await session.scalar(select(func.count(ProductVariant.id)))
        out_of_stock = await session.scalar(
            select(func.count(ProductVariant.id)).where(ProductVariant.stock_quantity == 0)
        )

    print(
        f"[BACCHI SEED] +{created_products} products, +{created_variants} variants created. "
        f"Totals: {total_products} products, {total_variants} SKUs ({out_of_stock} sold-out for demo)."
    )


if __name__ == "__main__":
    asyncio.run(seed_database())
