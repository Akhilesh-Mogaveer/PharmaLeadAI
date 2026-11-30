
from representative import Representative

# Create a representative
rep1 = Representative(
    representative_id="R001",
    name="Rahul",
    territory="Bengaluru",
    product_specialization=["Cardiology", "Diabetes"],
    customer_segment_expertise=["Hospitals", "Clinics"],
    active_workload=6,
    maximum_capacity=10,
    availability=True,
    previous_customer_relationships=["H001", "H002"],
    performance_history={"sales": 85, "conversion_rate": 70}
)

# Display representative information
print("Representative:", rep1.name)
print("Territory:", rep1.territory)
print("Remaining Capacity:", rep1.get_remaining_capacity())
print("Capacity Utilization:", rep1.get_capacity_utilization(), "%")
print("Has Capacity:", rep1.has_capacity())
print("Available:", rep1.is_available_for_assignment())
