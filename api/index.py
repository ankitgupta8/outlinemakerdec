import sys
import os

# Add the root directory and the backend directory to the system path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.append(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend"))

# Import the FastAPI app
from backend.main import app

# Vercel needs the app variable to be available in the main scope.
