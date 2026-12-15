from enum import StrEnum
from pydantic import Field
from typing_extensions import Annotated

class Theme(StrEnum):
    MIDNIGHT = "midnight"
    EMBER = "ember"
    CRIMSON = "crimson"
    DAYLIGHT = "daylight"


#* Locale = local language preference , using regex for detection and validation
LocaleStr = Annotated[str, Field(pattern=r"^[a-z]{2}(-[A-Z]{2})?$", examples=["en", "en-US", "hi-IN"])]