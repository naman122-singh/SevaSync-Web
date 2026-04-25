import math
from typing import List
from . import models

def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    # Haversine formula for distance in km
    if None in (lat1, lon1, lat2, lon2):
        return 99999.0
        
    R = 6371.0 # Earth radius in kilometers

    dLat = math.radians(lat2 - lat1)
    dLon = math.radians(lon2 - lon1)
    a = math.sin(dLat / 2) * math.sin(dLat / 2) + \
        math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * \
        math.sin(dLon / 2) * math.sin(dLon / 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    distance = R * c
    return distance

def get_matches(request: models.Request, volunteers: List[models.User]) -> List[dict]:
    """
    Score = (Skill Match + Distance + Urgency Weight)
    For MVP, we'll assign a score: lower is better.
    """
    matches = []
    
    urgency_multiplier = 1.0
    if request.urgency == models.UrgencyEnum.high:
        urgency_multiplier = 0.5
    elif request.urgency == models.UrgencyEnum.low:
        urgency_multiplier = 1.5
        
    for vol in volunteers:
        # Distance score
        dist = calculate_distance(request.lat, request.lng, vol.lat, vol.lng)
        
        # Skill Match
        skill_bonus = 0
        if vol.skills and request.category.lower() in vol.skills.lower():
            skill_bonus = -10.0 # Reduce score (better) if skills match
            
        score = (dist * urgency_multiplier) + skill_bonus
        
        matches.append({
            "volunteer": vol,
            "distance_km": round(dist, 2),
            "score": round(score, 2)
        })
        
    # Sort by score ascending
    matches.sort(key=lambda x: x["score"])
    
    return matches
