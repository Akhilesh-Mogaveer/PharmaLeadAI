
from representative import Representative
from representative_manager import RepresentativeManager

# Create manager
manager = RepresentativeManager()

# Create first representative
rep1 = Representative(
    "R001", "Rahul", "Bengaluru",
    ["Cardiology"], ["Hospitals"],
    6, 10, True,
    ["H001"], {"sales": 85}
)

# Create second representative
rep2 = Representative(
    "R002", "Priya", "Mangaluru",
    ["Diabetes"], ["Clinics"],
    10, 10, True,
    ["H002"], {"sales": 90}
)

# Add representatives
manager.add_representative(rep1)
manager.add_representative(rep2)

# Display all representatives
print("\nAll Representatives:")
for rep in manager.get_all_representatives():
    print(rep.representative_id, "-", rep.name)

# Display available representatives
print("\nAvailable Representatives:")
for rep in manager.get_available_representatives():
    print(rep.representative_id, "-", rep.name)

# Search representative
print("\nSearch Result:")
result = manager.get_representative("R001")

if result:
    print("Found:", result.name)
else:
    print("Representative not found")
