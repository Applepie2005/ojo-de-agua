from dataclasses import dataclass


SOIL_CAPACITY_MM = {
    "arenoso": 60.0,
    "franco": 100.0,
    "arcilloso": 140.0,
}

STAGES = ("inicial", "desarrollo", "media", "final")


@dataclass(frozen=True)
class CropDefinition:
    name: str
    kc_initial: float
    kc_development: float
    kc_mid: float
    kc_late: float

    def kc_for_stage(self, stage: str) -> float:
        values = {
            "inicial": self.kc_initial,
            "desarrollo": self.kc_development,
            "media": self.kc_mid,
            "final": self.kc_late,
        }
        return values[stage]


CROPS = {
    "maiz": CropDefinition("maiz", 0.35, 0.75, 1.15, 0.60),
    "arroz": CropDefinition("arroz", 1.05, 1.10, 1.20, 0.90),
    "tomate": CropDefinition("tomate", 0.60, 0.85, 1.15, 0.80),
    "platano": CropDefinition("platano", 0.50, 0.80, 1.10, 0.95),
    "yuca": CropDefinition("yuca", 0.30, 0.60, 0.90, 0.50),
}


def get_crop(name: str) -> CropDefinition:
    try:
        return CROPS[name]
    except KeyError as exc:
        raise ValueError(f"Cultivo no soportado: {name}") from exc


def validate_stage(stage: str) -> str:
    if stage not in STAGES:
        raise ValueError(f"Etapa no soportada: {stage}")
    return stage


def validate_texture(texture: str) -> str:
    if texture not in SOIL_CAPACITY_MM:
        raise ValueError(f"Textura no soportada: {texture}")
    return texture
