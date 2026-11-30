
class RepresentativeManager:

    def __init__(self):
        self.representatives = []

    # Add a representative
    def add_representative(self, representative):
        for rep in self.representatives:
            if rep.representative_id == representative.representative_id:
                print("Representative ID already exists!")
                return

        self.representatives.append(representative)
        print("Representative added successfully!")

    # Find representative by ID
    def get_representative(self, representative_id):
        for rep in self.representatives:
            if rep.representative_id == representative_id:
                return rep

        return None

    # Display all representatives
    def get_all_representatives(self):
        return self.representatives

    # Find available representatives
    def get_available_representatives(self):
        available = []

        for rep in self.representatives:
            if rep.is_available_for_assignment():
                available.append(rep)

        return available
